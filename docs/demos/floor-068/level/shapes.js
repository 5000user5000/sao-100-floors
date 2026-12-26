// Houses, towers, buttresses and the other things a city repeats · MIT · AI-assisted · @5000user5000
import { seeded, mix, clamp, TAU } from './plan.js';
import { tone } from './stuff.js';

const { sin, cos, PI, max, min, round, floor, hypot, atan2 } = Math;

// Which way a wall must run for its front to look the given way.
const sides = { s: (r, e) => [[r[0], r[3] - e], [r[2], r[3] - e]], n: (r, e) => [[r[2], r[1] + e], [r[0], r[1] + e]], e: (r, e) => [[r[2] - e, r[3]], [r[2] - e, r[1]]], w: (r, e) => [[r[0] + e, r[1]], [r[0] + e, r[3]]] };
export const run = (r, side, e = 0.25) => sides[side](r, e);

// A town house: masonry below, plaster and timber above, a steep slate roof. Solid all through.
export function house(b, r, y, o = {}) {
  const [x0, z0, x1, z1] = r, rnd = seeded(o.seed ?? Math.abs(round(x0 * 131 + z0 * 717)) + 3), w = x1 - x0, d = z1 - z0;
  const floors = o.floors ?? 3, ground = o.ground ?? 3.7, high = o.high ?? 3.1, front = o.front ?? 's', faces = o.faces ?? front, top = ground + high * (floors - 1);
  const stone = o.stone ?? 'brick', c = o.c ?? [tone.lime, tone.ash, tone.grey, 0xbdb6b0][floor(rnd() * 4)], upperC = o.upperC ?? [0xc9c0b4, 0xb3aeb0, 0xa9a29c, 0xc4b7a6][floor(rnd() * 4)];
  const lit = o.lit ?? 0.12, jut = o.jut ?? (o.timber === false ? 0 : 0.32);
  if (o.solid !== false) b.block((x0 + x1) / 2, y - (o.sunk ?? 0), (z0 + z1) / 2, w, y + top, d);
  const along = o.along ?? ('ns'.includes(front) ? 'z' : 'x'), rise = o.rise ?? (along === 'x' ? d : w) * (0.62 + rnd() * 0.22);
  for (const side of 'nsew') {
    if (o.party?.includes(side)) continue;
    const show = faces.includes(side), [p, q] = run(r, side), len = hypot(q[0] - p[0], q[1] - p[1]);
    for (let f = 0; f < floors; f++) {
      const base = f ? ground + high * (f - 1) : -(o.sunk ?? 0), h = f ? high : ground + (o.sunk ?? 0), up = f > 0 && o.timber !== false, holes = [];
      if (show) {
        const n = max(1, floor(len / (o.bay ?? 2.5)));
        for (let i = 0; i < n; i++) {
          const at = len * (i + 0.5) / n, bright = rnd() < lit, glass = { c: bright ? 0xffb263 : 0x31405c, glow: bright ? 1 : 0.05, style: up ? 0 : 1 };
          if (!f && side === front && i === (o.doorAt ?? floor(n / 2)) && o.door !== false) holes.push({ at, w: 1.35, h: 2.7, sill: o.sunk ?? 0, leaf: { c: [0x6a5444, 0x4d5a66, 0x6d4038, 0x4b5b50][floor(rnd() * 4)] }, shut: true, frame: 'front', frameM: 'ashlar', frameC: tone.bone });
          else if (f || rnd() < 0.8) holes.push({ at, w: up ? 0.95 : 1.05, h: up ? 1.55 : 2, sill: (f ? 0.95 : 1.05) + (f ? 0 : o.sunk ?? 0), flat: up, glass: { ...glass, plain: true }, frame: 'front', frameM: up ? 'timber' : 'ashlar', frameC: up ? tone.wood : tone.bone, frameW: up ? 0.12 : 0.16, lamp: bright && o.light !== false ? 'out' : null, power: 3.2 });
        }
      }
      const out = up ? jut : 0, dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len, nx = -dz, nz = dx;
      const a = [p[0] + nx * out - dx * out, p[1] + nz * out - dz * out], e = [q[0] + nx * out + dx * out, q[1] + nz * out + dz * out];
      for (const k of holes) k.at += out;
      b.wall(a, e, y + base, h, up ? 'plaster' : stone, { t: 0.5, c: up ? upperC : c, holes, solid: false, caps: up });
      if (up && show) beams(b, a, e, y + base, h, holes, rnd, 0.25);
      if (!f && show) b.band(p, q, y - (o.sunk ?? 0), 'plinth', 'ashlar', { t: 0.5, c: tone.ash, sides: [1], gaps: holes.filter(k => k.leaf) });
      if (up && f === 1 && show) for (let i = 0; i <= round(len / 1.1); i++) { const s = clamp(i * 1.1, 0.15, len - 0.15); b.trim(() => b.box([p[0] + dx * s + nx * 0.42, y + base - 0.24, p[1] + dz * s + nz * 0.42], [0.18, 0.24, 0.72], 'timber', { c: tone.wood, yaw: atan2(nx, nz) })); }
    }
  }
  const j = floors > 1 && o.timber !== false ? jut : 0;
  if (o.roof !== false) {
    b.roof([x0 - j, z0 - j, x1 + j, z1 + j], y + top, rise, 'slate', { along, c: o.roofC ?? [0xffffff, 0xd9dde6, 0xc9ccd6, 0xe6dfe0][floor(rnd() * 4)], wall: o.timber === false ? stone : 'plaster', wallC: o.timber === false ? c : upperC, eave: 0.5, hip: o.hip, walk: o.walk });
    const cx = mix(x0, x1, along === 'x' ? 0.2 + rnd() * 0.6 : 0.24), cz = mix(z0, z1, along === 'x' ? 0.24 : 0.2 + rnd() * 0.6);
    if (o.chimney !== false) chimney(b, cx, y + top + rise * 0.25, cz, rise * 0.95 + 0.6, rnd);
    if (o.dormers) for (let i = 0; i < o.dormers; i++) dormer(b, r, y + top, rise, along, (i + 0.5) / o.dormers, o.front === 'n' || o.front === 'w' ? -1 : 1, rnd() < lit * 2);
  }
  return { top: y + top, rise };
}
function beams(b, p, q, y, h, holes, rnd, half) {
  const len = hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len, nx = -dz, nz = dx, yaw = atan2(-dz, dx), c = tone.wood;
  const at = (s, up, out = half + 0.03) => [p[0] + dx * s + nx * out, y + up, p[1] + dz * s + nz * out];
  b.box(at(len / 2, 0), [len, 0.22, 0.12], 'timber', { yaw, c }); b.box(at(len / 2, h - 0.2), [len, 0.2, 0.12], 'timber', { yaw, c });
  const posts = [0.1, len - 0.1]; for (const k of holes) posts.push(k.at - k.w / 2 - 0.18, k.at + k.w / 2 + 0.18);
  for (const s of posts) b.box(at(clamp(s, 0.1, len - 0.1), 0.2), [0.17, h - 0.4, 0.11], 'timber', { yaw, c });
  posts.sort((a, e) => a - e);
  b.trim(() => { for (let i = 0; i + 1 < posts.length; i += 1) { const w = posts[i + 1] - posts[i]; if (w < 0.5 || w > 2.4 || holes.some(k => k.at > posts[i] && k.at < posts[i + 1])) continue; const s = (posts[i] + posts[i + 1]) / 2, l = hypot(w, h - 0.5); b.box(at(s, h / 2 - l / 2 + 0.05, half + 0.02), [0.13, l, 0.09], 'timber', { yaw, roll: (rnd() < 0.5 ? 1 : -1) * atan2(w, h - 0.5), c }); } });
}
export function chimney(b, x, y, z, h, rnd = seeded(5)) {
  b.box([x, y, z], [0.95, h, 0.8], 'brick', { c: 0xa8a2a4 }); b.box([x, y + h, z], [1.15, 0.16, 1], 'ashlar', { c: tone.ash });
  b.trim(() => { for (const s of [-0.24, 0.24]) b.turn([x + s, y + h + 0.16, z], [[0.15, 0], [0.12, 0.42], [0.16, 0.5]], 'brick', { c: 0xb08a78, sides: 8 }); });
}
function dormer(b, [x0, z0, x1, z1], y, rise, along, k, s, bright) {
  const half = (along === 'x' ? z1 - z0 : x1 - x0) / 2, out = half * 0.62, h0 = rise * (1 - out / half), w = 1.5, x = along === 'x' ? mix(x0, x1, k) : (x0 + x1) / 2 + s * out, z = along === 'x' ? (z0 + z1) / 2 + s * out : mix(z0, z1, k);
  const depth = out * 0.9, r = along === 'x' ? [x - w / 2, min(z, z - s * depth), x + w / 2, max(z, z - s * depth)] : [min(x, x - s * depth), z - w / 2, max(x, x - s * depth), z + w / 2], side = along === 'x' ? (s > 0 ? 's' : 'n') : s > 0 ? 'e' : 'w', [p, q] = run(r, side, 0.1);
  b.wall(p, q, y + h0, 1.7, 'plaster', { t: 0.2, c: 0xb7b0a8, solid: false, holes: [{ at: w / 2, w: 0.85, h: 1.15, sill: 0.35, glass: { c: bright ? 0xffb263 : 0x31405c, glow: bright ? 1 : 0.05, plain: true }, frame: 'front', frameM: 'timber', frameC: tone.wood }] });
  b.roof(r, y + h0 + 1.7, 0.95, 'slate', { along: along === 'x' ? 'z' : 'x', eave: 0.2, wall: 'plaster', wallC: 0xb7b0a8 });
  const c = [(r[0] + r[2]) / 2, y + h0, (r[1] + r[3]) / 2]; b.box(c, [r[2] - r[0] - 0.12, 1.7, r[3] - r[1] - 0.12], 'plaster', { c: 0xa19a96, bevel: 0 });
}

// A stepped buttress standing against a wall. Yaw points away from the wall. `cut` ends it early, where a landing rests on it. `firm` is how many steps, from the ground, stop a body.
export function buttress(b, x, y, z, yaw, h, o = {}) {
  const w = o.w ?? 1.2, d = o.d ?? 1.8, m = o.m ?? 'ashlar', c = o.c ?? tone.lime, at = (out, up) => [x + sin(yaw) * out, y + up, z + cos(yaw) * out], steps = o.steps ?? 3;
  for (let i = 0; i < steps; i++) {
    const a = h * i / steps, whole = h * (i + 1) / steps, e = Math.min(whole, o.cut ?? whole); if (e <= a) break; const dd = d * (1 - i / (steps + 0.4)), ww = w * (1 - i * 0.09);
    b.box(at(dd / 2, a), [ww, e - a, dd], m, { yaw, c, solid: i < (o.firm ?? 1), bevel: 0.05 });
    if (e === whole) b.box(at(dd / 2 + 0.06, e - 0.16), [ww + 0.16, 0.2, dd + 0.14], m, { yaw, c, bevel: 0.06 });
  }
  if (o.pinnacle !== false && !(o.cut < h)) pinnacle(b, ...at(d * 0.32, h), w * 0.42, o.pin ?? h * 0.22, { m, c });
}
export function pinnacle(b, x, y, z, r, h, o = {}) {
  const m = o.m ?? 'ashlar', c = o.c ?? tone.lime;
  b.box([x, y, z], [r * 2, h * 0.34, r * 2], m, { c });
  b.turn([x, y + h * 0.34, z], [[r * 1.5, 0], [r * 1.3, h * 0.05], [r * 0.96, h * 0.07], [r * 0.1, h * 0.58], [r * 0.34, h * 0.6], [r * 0.34, h * 0.63], [0, h * 0.7]], m, { sides: 4, flat: true, yaw: PI / 4, c });
  b.trim(() => { for (let i = 0; i < 4; i++) for (let k = 1; k < 4; k++) { const a = i * PI / 2 + PI / 4, t = k / 4.4, q = r * 0.96 * (1 - t) + 0.02; b.box([x + sin(a) * q, y + h * (0.41 + 0.5 * t), z + cos(a) * q], [r * 0.28, r * 0.3, r * 0.34], m, { yaw: a, c, tilt: -0.5 }); } });
}
export function spire(b, x, y, z, r, h, o = {}) {
  const c = o.c ?? 0xc9ccd6, m = o.m ?? 'slate';
  b.turn([x, y, z], [[r * 1.12, 0], [r * 1.02, h * 0.02], [r * 0.52, h * 0.47], [r * 0.08, h * 0.95], [r * 0.2, h * 0.96], [r * 0.2, h * 0.975], [0, h]], m, { sides: o.sides ?? 8, flat: true, yaw: PI / 8, c, ash: 0.9 });
  b.turn([x, y + h, z], [[0.09, -0.2], [0.05, h * 0.06], [0.2, h * 0.065], [0.2, h * 0.075], [0.03, h * 0.08], [0, h * 0.14]], 'metal', { sides: 6, c: tone.brass });
  if (o.ribs !== false) for (let i = 0; i < (o.sides ?? 8); i++) { const a = (i + 0.5) * TAU / (o.sides ?? 8) + PI / 8 - TAU / (o.sides ?? 8) / 2; b.rope([x + sin(a) * r * 1.03, y, z + cos(a) * r * 1.03], [x + sin(a) * r * 0.09, y + h * 0.95, z + cos(a) * r * 0.09], 0, 0.09, 'ashlar', { n: 1, c: tone.lime }); }
}
// A square tower: tall lights, corner buttresses, a crown.
export function tower(b, x, z, y, half, h, o = {}) {
  const m = o.m ?? 'ashlar', c = o.c ?? tone.lime, r = [x - half, z - half, x + half, z + half], stages = o.stages ?? 3;
  if (o.solid !== false) b.block(x, y, z, half * 2, y + h, half * 2);
  for (const side of o.faces ?? 'nsew') {
    const [p, q] = run(r, side, 0.3);
    for (let i = 0; i < stages; i++) {
      const y0 = h * i / stages, hh = h / stages, wide = half * (o.light ?? 0.55), bright = o.lit?.(i, side) ?? false;
      const hole = i || o.low ? [{ at: half, w: wide, h: hh * 0.66, sill: hh * 0.18, rise: wide * 0.95, glass: { c: bright ? o.glow ?? 0xffb263 : 0x3a4c70, glow: bright ? 1.1 : 0.06, style: 2 }, lamp: bright ? 'out' : null, frame: 'front' }] : o.foot?.[side] ?? [];
      b.wall(p, q, y + y0, hh, m, { t: 0.6, c, holes: hole, solid: false });
      b.band(p, q, y + y0 + hh, i === stages - 1 ? 'cornice' : 'string', m, { t: 0.6, c, sides: [1], size: i === stages - 1 ? 1.3 : 1.4 });
      if (!i) b.band(p, q, y, 'plinth', m, { t: 0.6, c, sides: [1], size: 1.4, gaps: hole.filter(k => k.sill < 0.5) });
    }
  }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const px = x + sx * half, pz = z + sz * half;
    b.box([px, y, pz], [half * 0.34, h, half * 0.34], m, { c, bevel: 0.08 });
    if (o.pins !== false) pinnacle(b, px, y + h, pz, half * 0.17, h * 0.2 + 2, { m, c });
  }
  if (o.crown !== false) for (const side of 'nsew') { const [p, q] = run(r, side, 0.2); b.rail([p[0], y + h, p[1]], [q[0], y + h, q[1]], 'gothic', { solid: false, c, h: 1.3 }); }
  if (o.spire) spire(b, x, y + h, z, half * 0.94, o.spire, { c: o.spireC });
}

export function lampPost(b, x, y, z, o = {}) {
  const h = o.h ?? 3.7;
  b.turn([x, y, z], [[0.3, 0], [0.3, 0.1], [0.2, 0.16], [0.22, 0.34], [0.09, 0.5], [0.07, 0.9], [0.11, 0.96], [0.06, 1.04], [0.05, h - 0.5], [0.1, h - 0.44], [0.03, h - 0.3]], 'metal', { c: 0x4a4e57, sides: 8, solid: 0.16 });
  lanternAt(b, x, y + h - 0.32, z, o);
}
// Iron rungs let into a wall.
export function rungs(b, x, z, y0, y1, yaw) { const s = [cos(yaw) * 0.26, -sin(yaw) * 0.26]; for (const k of [-1, 1]) b.rope([x + s[0] * k, y0, z + s[1] * k], [x + s[0] * k, y1 + 0.9, z + s[1] * k], 0, 0.032, 'metal', { n: 1, c: 0x5a5a5e }); for (let y = y0 + 0.3; y < y1 + 0.6; y += 0.32) b.rope([x - s[0], y, z - s[1]], [x + s[0], y, z + s[1]], 0, 0.02, 'metal', { n: 1, c: 0x6a6a6e }); }
export function lanternAt(b, x, y, z, o = {}) {
  const c = 0x43464e, k = o.size ?? 1;
  b.turn([x, y, z], [[0.05, 0], [0.17 * k, 0.05], [0.17 * k, 0.08]], 'metal', { c, sides: 6 });
  b.turn([x, y + 0.08, z], [[0.12 * k, 0], [0.17 * k, 0.44 * k]], 'glass', { c: o.glass ?? 0xffb865, glow: 3.4, sides: 6, flat: true });
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; b.rope([x + sin(a) * 0.13 * k, y + 0.08, z + cos(a) * 0.13 * k], [x + sin(a) * 0.185 * k, y + 0.08 + 0.44 * k, z + cos(a) * 0.185 * k], 0, 0.012, 'metal', { n: 1, c }); }
  b.turn([x, y + 0.08 + 0.44 * k, z], [[0.24 * k, 0], [0.2 * k, 0.05], [0.07 * k, 0.24 * k], [0.09 * k, 0.28 * k], [0, 0.4 * k]], 'metal', { c, sides: 6 });
  b.lamp('lantern', [x, y + 0.36, z], { k: o.k ?? 1, bare: true, color: o.color });
}
// A lantern on an iron arm fixed to a wall. Yaw points out of the wall.
export function wallLamp(b, x, y, z, yaw, o = {}) {
  const out = o.out ?? 0.62, ex = x + sin(yaw) * out, ez = z + cos(yaw) * out;
  b.box([x + sin(yaw) * 0.04, y - 0.25, z + cos(yaw) * 0.04], [0.14, 0.6, 0.08], 'metal', { yaw, c: 0x43464e });
  b.rope([x, y + 0.24, z], [ex, y + 0.3, ez], -0.06, 0.022, 'metal', { n: 6, c: 0x43464e }); b.rope([x, y - 0.18, z], [mix(x, ex, 0.7), y + 0.24, mix(z, ez, 0.7)], 0.05, 0.016, 'metal', { n: 5, c: 0x43464e });
  lanternAt(b, ex, y - 0.5, ez, { size: 0.86, ...o });
}
// Many small flames. One light stands for the whole cluster.
export function candles(b, x, y, z, n, r, seed, o = {}) {
  const rnd = seeded(seed * 61 + 7);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, h = 0.07 + rnd() * 0.24, w = 0.028 + rnd() * 0.02, px = x + sin(a) * d, pz = z + cos(a) * d;
    b.turn([px, y, pz], [[w * 1.5, 0], [w, 0.02], [w * 0.92, h], [w * 0.5, h - 0.01]], 'plaster', { c: 0xf0dfc0, sides: 6, glow: 0.35 });
    b.custom('flame', { at: [px, y + h + 0.045, pz], size: 0.05 + rnd() * 0.02 });
  }
  b.lamp('candles', [x, y + 0.5, z], { bare: true, k: o.k ?? clamp(n / 9, 0.4, 2.2) });
}
export function brazier(b, x, y, z, o = {}) {
  b.turn([x, y, z], [[0.5, 0], [0.5, 0.08], [0.16, 0.16], [0.11, 0.5], [0.2, 0.62], [0.14, 0.72], [0.52, 0.98], [0.62, 1.2], [0.58, 1.22], [0.5, 1.06], [0, 1]], 'metal', { c: 0x4c4742, sides: 10, solid: 0.5 });
  b.trim(() => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8; b.turn([x + sin(a) * 0.6, y + 1.18, z + cos(a) * 0.6], [[0.035, 0], [0.05, 0.08], [0, 0.26]], 'metal', { c: 0x4c4742, sides: 4 }); } });
  if (o.fire !== false) { b.custom('fire', { at: [x, y + 1.06, z], size: o.size ?? 1, flag: o.flag }); b.lamp('brazier', [x, y + 1.75, z], { bare: true, k: o.k ?? 1, flag: o.flag }); }
}
export function pedestal(b, x, y, z, half, h, o = {}) {
  const c = o.c ?? tone.lime, m = o.m ?? 'ashlar';
  b.box([x, y, z], [half * 2.3, h * 0.2, half * 2.3], m, { c, yaw: o.yaw, solid: true }); b.box([x, y + h * 0.2, z], [half * 1.86, h * 0.62, half * 1.86], m, { c, yaw: o.yaw }); b.box([x, y + h * 0.82, z], [half * 2.2, h * 0.18, half * 2.2], m, { c, yaw: o.yaw, bevel: 0.07 });
  b.block(x, y, z, half * 2.1, y + h, half * 2.1, o.yaw ?? 0);
}
// A row of pointed arches on piers, walked under. Runs from p to q at one height.
export function arcade(b, p, q, y, n, o = {}) {
  const len = hypot(q[0] - p[0], q[1] - p[1]), bay = len / n, w = bay - (o.pier ?? 0.9), h = o.h ?? 4.6, m = o.m ?? 'ashlar', c = o.c ?? tone.lime;
  b.wall(p, q, y, o.top ?? h + 1.4, m, { t: o.t ?? 0.7, c, holes: Array.from({ length: n }, (_, i) => o.skip?.includes(i) ? null : { at: bay * (i + 0.5), w, h, sill: 0, rise: w * (o.point ?? 0.85), frameW: 0.24 }).filter(Boolean), cornice: o.cornice ?? 0.9, plinth: o.plinth });
}
export function banner(b, x, y, z, yaw, w, drop, c, o = {}) {
  const ax = cos(yaw) * w / 2, az = -sin(yaw) * w / 2, out = o.out ?? 0.35, ox = x + sin(yaw) * out, oz = z + cos(yaw) * out;
  b.rope([ox - ax * 1.12, y, oz - az * 1.12], [ox + ax * 1.12, y, oz + az * 1.12], 0, 0.035, 'metal', { n: 1, c: tone.brass }); b.rope([x, y + 0.1, z], [ox, y, oz], 0, 0.03, 'metal', { n: 1, c: 0x43464e });
  b.cloth([ox - ax, y - 0.03, oz - az], [ox + ax, y - 0.03, oz + az], drop, c, { tail: o.tail ?? 'point', crest: o.crest ?? 1 });
}
// A round tower wall in flat panels. `each(k, angle)` may give a panel its openings, or return false to leave it out.
export function drumWall(b, x, z, r, n, y, h, m, o = {}, each = () => ({})) {
  const half = (r + (o.t ?? 0.8) / 2) * Math.tan(PI / n); // Long enough to meet on the outside.
  for (let k = 0; k < n; k++) {
    const a = k * TAU / n, own = each(k, a > PI ? a - TAU : a); if (own === false) continue;
    const cx = x + sin(a) * r, cz = z + cos(a) * r;
    b.wall([cx - cos(a) * half, cz + sin(a) * half], [cx + cos(a) * half, cz - sin(a) * half], y, h, m, { caps: false, ...o, ...own, holes: (own.holes ?? []).map(q => ({ at: half, ...q })) });
  }
}
// A railing that follows a spiral. `skip(k)` leaves gaps where it has fallen.
export function helixRail(b, x, z, r, a0, a1, y0, y1, kind = 'iron', o = {}) {
  const n = o.n ?? Math.ceil(Math.abs(a1 - a0) * r / 1.6), at = i => { const a = mix(a0, a1, i / n); return [x + sin(a) * r, mix(y0, y1, i / n), z + cos(a) * r]; };
  for (let i = 0; i < n; i++) if (!o.skip?.(i)) b.rail(at(i), at(i + 1), kind, { c: o.c, h: o.h });
}
// A plain bench, for rooms where no ash has fallen.
export function form(b, x, y, z, yaw, w = 1.7) {
  const at = (u, v) => [x + cos(yaw) * u + sin(yaw) * v, z - sin(yaw) * u + cos(yaw) * v];
  b.box([x, y + 0.42, z], [w, 0.07, 0.36], 'plank', { yaw, c: tone.oak }); for (const s of [-1, 1]) { const [px, pz] = at(s * (w / 2 - 0.2), 0); b.box([px, y, pz], [0.09, 0.42, 0.32], 'timber', { yaw, c: tone.wood }); }
  b.block(x, y, z, w, y + 0.6, 0.4, yaw);
}
// A gable: the triangle of wall that closes the end of a roof.
export function gable(b, p, q, y, h, m, o = {}) { const len = hypot(q[0] - p[0], q[1] - p[1]); b.wall(p, q, y, h, m, { t: 0.4, ...o, top: [[0, 0.02], [len / 2, h], [len, 0.02]] }); }
export { TAU, sin, cos, PI, mix, clamp, seeded, tone, hypot, atan2, max, min, round, floor };
export const bellLiftRadius = 1.1;

// A square cut goes right through the slab. Fill its corners up to the circular
// walk surface supplied by b.lift, without leaving a ceiling across the shaft.
export function liftLanding(b, rect, y, { x, z, r }, options) {
  const a = r + 0.18, cut = [x - a, z - a, x + a, z + a];
  b.floor(rect, y, 'flag', { ...options, cuts: [cut] });
  b.lid(cut, y, 'flag', { ...options, side: false, round: [x, z, r + 0.06] });
}

// The two guides run beside the deck so riders can see through the frame.
export function windingBeam(b, { x, z, r }, y, span) {
  b.box([x, y, z], [0.38, 0.36, span], 'timber', { c: tone.dark, bevel: 0.04 });
  for (const s of [-1, 1]) {
    const u = z + s * (r - 0.08);
    b.box([x, y - 0.25, u], [0.42, 0.67, 0.24], 'metal', { c: tone.iron });
    b.turn([x + 0.13, y - 0.21, u], [[0, 0], [0.26, 0], [0.26, 0.09], [0.2, 0.12], [0.2, 0.24], [0.26, 0.27], [0.26, 0.36], [0, 0.36]], 'metal', { roll: PI / 2, sides: 16, c: tone.iron });
    b.turn([x - 0.24, y - 0.21, u], [[0.13, 0], [0.09, 0.06], [0, 0.06]], 'metal', { roll: PI / 2, sides: 8, c: 0x827b73 });
  }
}

// A square shaft seen from its mouth. What is at the bottom belongs to another quarter, so from up here it is only dark.
export function throat(b, [x0, z0, x1, z1], y, deep) {
  const back = { m: 'brick', c: 0x6d6a70 };
  for (const side of 'nsew') { const [p, q] = run([x0, z0, x1, z1], side, -0.1); b.wall(p, q, y - deep, deep, 'brick', { t: 0.2, c: 0x6d6a70, solid: false, caps: false, back }); }
  b.lid([x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1], y - deep, 'slate', { c: 0x000000, t: 0.05 });
}
