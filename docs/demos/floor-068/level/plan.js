// The city as data. The walker, the mason, the lamplight and the map all read this one plan · MIT · AI-assisted · @5000user5000
//
// x runs east, z runs south, y runs up, in metres. Everything stands on its own `y`.
// Yaw turns local +z towards (sin yaw, cos yaw), the way three.js turns `rotation.y`.

export const TAU = Math.PI * 2;
export const seeded = seed => { seed = Math.abs(Math.floor(seed * 1009)) % 2147483645 + 1; return () => (seed = seed * 16807 % 2147483647) / 2147483647; };
export const mix = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// A pointed arch of span `w` and rise `r`, measured from its springing line. r = w / 2 is a round one.
export function archHeight(x, w, r) {
  if (r <= 0) return 0;
  const c = (r * r - w * w / 4) / w, big = w / 2 + c;
  return Math.sqrt(Math.max(0, big * big - (Math.abs(x) + c) ** 2));
}
export const archRise = hole => hole.flat ? 0 : Math.min(hole.rise ?? hole.w * 0.86, hole.h * 0.8);

// Smooth repeatable bumps, for ash that the wind has laid.
const cast = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };
export function ripple(x, z, size) {
  x /= size; z /= size; const i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k, a = u * u * (3 - 2 * u), e = v * v * (3 - 2 * v);
  return mix(mix(cast(i, k), cast(i + 1, k), a), mix(cast(i, k + 1), cast(i + 1, k + 1), a), e);
}

// Everything a lamp can be: light colour, strength and how far it is allowed to reach.
export const lampKinds = {
  hearth: { color: 0xff8f3c, power: 34, reach: 22 },
  brazier: { color: 0xff9444, power: 20, reach: 17 },
  torch: { color: 0xff9a4a, power: 12, reach: 13 },
  lantern: { color: 0xffbf78, power: 9, reach: 12 },
  candles: { color: 0xffae5c, power: 5, reach: 8 },
  candle: { color: 0xffae5c, power: 1.6, reach: 5 },
  window: { color: 0xffb56a, power: 7, reach: 11 },
  chandelier: { color: 0xffc588, power: 26, reach: 19 },
  blue: { color: 0x4f97ff, power: 12, reach: 14 },
  daylight: { color: 0xffe2b8, power: 60, reach: 26 },
};

export function createPlan() {
  const out = { parts: [], floors: [], solids: [], lamps: [], props: [], foes: [], finds: [], bodies: [], doors: [], lifts: [], ladders: [], sites: {}, zones: [], water: [], swings: {}, homes: {} };
  let tag = 'south', fine = false;
  const add = (list, item) => (out[list].push(item), item);
  const part = (k, data) => add('parts', { k, tag, fine, ...data });

  // ---- what a body bumps into and stands on ----
  const block = (x, y0, z, sx, y1, sz, yaw = 0, extra) =>
    add('solids', { x, z, hx: sx / 2, hz: sz / 2, y0, y1, c: Math.cos(yaw), s: Math.sin(yaw), tag, ...extra });
  const drum = (x, y0, z, r, y1, extra) => add('solids', { x, z, r, y0, y1, tag, ...extra });
  const stand = (x, z, hx, hz, yaw, y0, y1, t = 0.5, extra) =>
    add('floors', { x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), y0, y1, t, tag, ...extra });

  const b = {
    out,
    // Group what follows. `tag` decides when it is drawn. `fine` marks trim that is skipped far away.
    in(name, build) { const before = tag; tag = name; build(b); tag = before; return b; },
    trim(build) { const before = fine; fine = true; build(b); fine = before; return b; },
    zone(id, data) { add('zones', { id, tag, ...data }); return b; },
    site(id, x, y, z, yaw = 0) { out.sites[id] = [x, y, z, yaw]; return b; },
    block, drum, stand, part,

    // A paved rectangle. Rectangular `cuts` leave openings. A round one is only cut from the stone, not from the walk.
    floor([x0, z0, x1, z1], y, m, o = {}) {
      let pieces = [[x0, z0, x1, z1]];
      for (const [a, c, d, e] of o.cuts ?? []) {
        pieces = pieces.flatMap(([p, q, r, s]) => a >= r || d <= p || c >= s || e <= q ? [[p, q, r, s]] : [
          [p, q, r, Math.max(q, c)], [p, Math.min(s, e), r, s], [p, Math.max(q, c), Math.max(p, a), Math.min(s, e)], [Math.min(r, d), Math.max(q, c), r, Math.min(s, e)],
        ].filter(([i, j, k, l]) => k - i > 0.01 && l - j > 0.01));
      }
      const t = o.t ?? 0.6;
      for (const [p, q, r, s] of pieces) {
        if (o.walk !== false) stand((p + r) / 2, (q + s) / 2, (r - p) / 2, (s - q) / 2, 0, y, y, t, { material: m });
        if (o.draw !== false) part('slab', { r: [p, q, r, s], y, t, m, c: o.c, side: o.side, round: o.round && o.round[0] > p && o.round[0] < r && o.round[1] > q && o.round[1] < s ? o.round : undefined, wet: o.wet, ash: o.ash, flood: o.flood });
      }
      return b;
    },
    // Ground that rolls: `high(x, z)` gives its height, for the eye and the foot alike.
    dunes([x0, z0, x1, z1], high, o = {}) {
      stand((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0, 0, o.t ?? 3, { high });
      if (o.draw !== false) part('land', { r: [x0, z0, x1, z1], high, m: o.m ?? 'flag', c: o.c ?? 0xb0aeb0, step: o.step ?? 1.6, ash: o.ash ?? 1, inside: o.inside });
      return b;
    },
    // Something that may be moved as one piece. It belongs to the quarter it is drawn in, and to any others named.
    swing(name, at, build, also = []) { out.swings[name] = at; out.homes[name] = [tag, ...also]; return b.in(name, build); },
    // A ceiling or awning nobody walks on.
    lid(r, y, m, o = {}) { return b.floor(r, y, m, { ...o, walk: false }); },
    // From one point to another, `w` wide. Stairs are drawn as steps and walked as a slope.
    ramp(a, z, w, m, o = {}) {
      const dx = z[0] - a[0], dz = z[2] - a[2], run = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
      stand((a[0] + z[0]) / 2, (a[2] + z[2]) / 2, w / 2, run / 2 + 0.02, yaw, a[1], z[1], o.t ?? 0.5, { material: m });
      // Drawn as solid stone down to `solid`, so nobody walks in under the steps from the side either.
      if (o.solid != null) for (let i = 0, n = Math.ceil(run); i < n; i++) {
        const k = (i + 0.5) / n, top = Math.min(mix(a[1], z[1], i / n), mix(a[1], z[1], (i + 1) / n)) - 0.02;
        if (top > o.solid + 0.05) block(mix(a[0], z[0], k), o.solid, mix(a[2], z[2], k), w, top, run / n, yaw);
      }
      if (o.draw !== false) part(o.smooth ? 'ramp' : 'stairs', { a, b: z, w, m, c: o.c, side: o.side, t: o.t ?? 0.5, solid: o.solid, ash: o.ash, step: o.step });
      for (const s of o.rails ?? []) b.rail([a[0] + Math.cos(yaw) * s * (w / 2 - 0.16), a[1], a[2] - Math.sin(yaw) * s * (w / 2 - 0.16)],
        [z[0] + Math.cos(yaw) * s * (w / 2 - 0.16), z[1], z[2] - Math.sin(yaw) * s * (w / 2 - 0.16)], o.rail ?? 'stone', { c: o.railC });
      return b;
    },
    // A ring or part of one, such as the floor of a round tower. `r0` = 0 fills it.
    ring(x, z, r0, r1, y, m, o = {}) {
      const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU;
      add('floors', { x, z, r0, r1, a0, a1, y0: y, y1: o.y1 ?? y, t: o.t ?? 0.5, tag, material: m });
      if (o.draw !== false) part('ring', { x, z, r0, r1, a0, a1, y0: y, y1: o.y1 ?? y, t: o.t ?? 0.5, m, c: o.c, steps: o.steps, ash: o.ash });
      return b;
    },
    // A wall from one point to another. Holes are doorways when they reach the ground.
    // hole: { at, w, h, sill, rise | flat, glass, frame, shut, bars, pass }. `pass` opens a doorway above the ground.
    wall(p, q, y, h, m, o = {}) {
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx), t = o.t ?? 0.8;
      const holes = (o.holes ?? []).map(k => ({ sill: 0, ...k, at: k.at < 0 ? len + k.at : k.at }));
      part('wall', { p, q, y, h, t, m, c: o.c, holes, top: o.top, len, yaw, back: o.back, ash: o.ash, caps: o.caps });
      const at = (s, side = 0) => [p[0] + dx * s / len + Math.sin(yaw) * side, p[1] + dz * s / len + Math.cos(yaw) * side];
      const high = o.top ? Math.max(...o.top.map(k => k[1])) : h;
      if (o.solid !== false) {
        const doors = holes.filter(k => (k.sill < 0.5 || k.pass) && !k.shut).sort((m1, m2) => m1.at - m2.at);
        // Between one jamb and the next, stone is wherever no opening is. One may stand above another.
        const jambs = [...new Set([0, len, ...doors.flatMap(k => [k.at - k.w / 2, k.at + k.w / 2])].map(s => Math.min(len, Math.max(0, s))))].sort((s1, s2) => s1 - s2);
        for (let i = 1; i < jambs.length; i++) {
          const from = jambs[i - 1], to = jambs[i], mid = (from + to) / 2, [x, z] = at(mid); let foot = 0;
          if (to - from <= 0.02) continue;
          const open = doors.filter(k => Math.abs(mid - k.at) < k.w / 2).map(k => [k.pass ? k.sill : 0, k.h ? k.sill + k.h : Infinity]).sort((o1, o2) => o1[0] - o2[0]);
          for (const [low, top] of [...open, [high, high]]) { if (low - foot > 1e-6) block(x, y + foot, z, to - from, y + low, t, yaw); foot = Math.max(foot, top); }
        }
      }
      for (const k of holes) if (k.lamp) {
        const [x, z] = at(k.at, (t / 2 + 0.7) * (k.lamp === 'in' ? -1 : 1));
        b.lamp('window', [x, y + k.sill + k.h * 0.45, z], { color: k.light, power: k.power ?? k.w * k.h * 0.9, bare: true });
      }
      if (o.plinth) b.band(p, q, y, 'plinth', m, { t, c: o.c, size: o.plinth, gaps: holes.filter(k => k.sill < 0.5) });
      if (o.cornice) b.band(p, q, y + h, 'cornice', o.corniceM ?? m, { t, c: o.c, size: o.cornice });
      return b;
    },
    // Moulding along both faces of a wall.
    band(p, q, y, shape, m, o = {}) { part('band', { p, q, y, shape, m, t: o.t ?? 0.8, c: o.c, size: o.size ?? 1, gaps: o.gaps, sides: o.sides }); return b; },
    // A free-standing block, `at` its base centre.
    box(at, size, m, o = {}) {
      const [x, y, z] = at, [sx, sy, sz] = size;
      part('box', { at, size, m, c: o.c, yaw: o.yaw ?? 0, tilt: o.tilt, roll: o.roll, bevel: o.bevel, taper: o.taper, ash: o.ash, glow: o.glow, sway: o.sway });
      if (o.solid) block(x, y, z, sx, y + sy, sz, o.yaw ?? 0);
      return b;
    },
    // Turned stone: shafts, bases, capitals, spires, urns. `form` is [[radius, height], …].
    turn(at, form, m, o = {}) {
      part('turn', { at, form, m, c: o.c, sides: o.sides ?? 12, yaw: o.yaw ?? 0, flat: o.flat, tilt: o.tilt, roll: o.roll, ash: o.ash, glow: o.glow });
      if (o.solid) drum(at[0], at[1], at[2], o.solid === true ? Math.max(...form.map(f => f[0])) : o.solid, at[1] + form.at(-1)[1]);
      return b;
    },
    // A clustered gothic pier, or a plain round one.
    pier(at, h, r, m, o = {}) {
      part('pier', { at, h, r, m, c: o.c, shafts: o.shafts ?? 8, yaw: o.yaw ?? 0, cap: o.cap ?? 1 });
      drum(at[0], at[1], at[2], r * 1.12, at[1] + h);
      return b;
    },
    // Four webs and their ribs over one bay.
    vault([x0, z0, x1, z1], y, rise, m, o = {}) { part('vault', { r: [x0, z0, x1, z1], y, rise, m, c: o.c, rib: o.rib ?? m, ribC: o.ribC, w: o.w ?? 0.34, holes: o.holes }); return b; },
    // A moulded arch between two points at springing height.
    arch(p, q, y, rise, m, o = {}) { part('arch', { p, q, y, rise, m, c: o.c, w: o.w ?? 0.5, d: o.d ?? 0.5, fill: o.fill }); return b; },
    // Pitched roof over a rectangle. The ridge runs along the longer side unless told otherwise.
    roof([x0, z0, x1, z1], y, h, m, o = {}) {
      const along = o.along ?? (x1 - x0 > z1 - z0 ? 'x' : 'z');
      part('roof', { r: [x0, z0, x1, z1], y, h, m, c: o.c, along, eave: o.eave ?? 0.45, hip: o.hip ?? 0, wall: o.wall, wallC: o.wallC, ash: o.ash });
      if (o.walk) {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, e = o.eave ?? 0.45;
        const hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, drop = along === 'x' ? h * e / hz : h * e / hx;
        for (const s of [-1, 1]) {
          if (along === 'x') stand(cx, cz + s * (hz + e) / 2, hx + e * 0.4, (hz + e) / 2, s > 0 ? 0 : Math.PI, y + h, y - drop, 0.4, { roof: true });
          else stand(cx + s * (hx + e) / 2, cz, hz + e * 0.4, (hx + e) / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2, y + h, y - drop, 0.4, { roof: true });
        }
      }
      return b;
    },
    // Balustrade, parapet or iron railing between two points, level or sloping.
    rail(p, q, kind = 'stone', o = {}) {
      if (o.draw !== false) part('rail', { p, q, kind, c: o.c, h: o.h ?? 1.05, m: o.m });
      const dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(Math.abs(q[1] - p[1]) / 1.2));
      if (o.solid !== false) for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, y0 = mix(p[1], q[1], i / n), y1 = mix(p[1], q[1], (i + 1) / n);
        block(p[0] + dx * k, Math.min(y0, y1) - 0.2, p[2] + dz * k, len / n, Math.max(y0, y1) + (o.h ?? 1.05) + (kind === 'merlon' ? 0.62 : 0), 0.34, Math.atan2(-dz, dx), { low: true, crest: kind === 'merlon' || undefined });
      }
      return b;
    },
    // A heap that has settled: ash, rubble, bones. Not walked on unless it is `firm`.
    heap(x, y, z, rx, h, rz, m, o = {}) { part('heap', { x, y, z, rx, h, rz, m, c: o.c, seed: o.seed ?? (x * 13.7 + z * 7.3), yaw: o.yaw ?? 0, rough: o.rough ?? 0.35, on: o.on ?? (o.inside ? 'ash' : undefined), inside: o.inside }); return b; },
    rocks(x, y, z, r, n, m, o = {}) { part('rocks', { x, y, z, r, n, m, c: o.c, size: o.size ?? 0.4, seed: o.seed ?? (x * 3.1 + z * 11.3 + n) }); return b; },
    cliff(line, y0, y1, m, o = {}) { part('cliff', { line, y0, y1, m, c: o.c, out: o.out ?? 2.5, seed: o.seed ?? 7 }); return b; },
    cloth(p, q, drop, c, o = {}) { part('cloth', { p, q, drop, c, m: o.m ?? 'cloth', tail: o.tail, sag: o.sag ?? 0, crest: o.crest }); return b; },
    rope(p, q, sag, r, m, o = {}) { part('rope', { p, q, sag, r, m, c: o.c, n: o.n ?? 10, sway: o.sway }); return b; },
    chain(p, q, sag, size, o = {}) { part('chain', { p, q, sag, size, c: o.c, sway: o.sway }); return b; },
    tree(x, y, z, h, seed, o = {}) { part('tree', { x, y, z, h, seed, c: o.c }); drum(x, y, z, h * 0.05, y + 3); return b; },
    glass(p, q, y, h, c, o = {}) { part('glass', { p, q, y, h, c, glow: o.glow ?? 1, rise: o.rise ?? 0, style: o.style ?? 0 }); return b; },
    custom(name, data) { part(name, data); return b; },
    // Borrowed models, drawn as instances by the prop shelf.
    prop(name, at, yaw = 0, scale = 1, o = {}) {
      add('props', { name, at, yaw, scale, tag, fine, tint: o.tint, tilt: o.tilt, roll: o.roll, id: o.id });
      if (o.solid) typeof o.solid === 'number' ? drum(at[0], at[1], at[2], o.solid, at[1] + (o.high ?? 1.4)) : block(at[0], at[1], at[2], o.solid[0], at[1] + o.solid[1], o.solid[2], yaw);
      return b;
    },
    // Light. `bare` ones have no visible flame of their own.
    lamp(kind, at, o = {}) { const k = lampKinds[kind]; add('lamps', { kind, at, tag, color: o.color ?? k.color, power: (o.power ?? k.power) * (o.k ?? 1), reach: o.reach ?? k.reach, bare: o.bare, flag: o.flag, aim: o.aim, size: o.size }); return b; },
    door(id, at, size, yaw, o = {}) { add('doors', { id, at, size, yaw, tag, ...o }); return b; },
    // A platform between floors. `also` names the other quarters it is seen from. A round one gets a lip, because the hole round it is cut square.
    lift(id, o) { add('lifts', { id, tag, ...o }); if (o.r) for (const y of o.stops) add('floors', { x: o.at[0], z: o.at[1], r0: o.r - 0.02, r1: o.r * 1.42 + 0.3, a0: 0, a1: TAU, y0: y, y1: y, t: 0.2, tag }); return b; },
    ladder(id, x, z, y0, y1, yaw, o = {}) { add('ladders', { id, x, z, y0, y1, yaw, tag, ...o }); return b; },
    pool(r, y, o = {}) { add('water', { r, y, tag, ...o }); return b; },
    foe(kind, at, yaw = 0, o = {}) { add('foes', { kind, at, yaw, ...o }); return b; },
    find(id, at, o = {}) { add('finds', { id, at, ...o }); return b; },
    // Somebody who will not get up. Drawn with the crowd.
    body(name, pose, at, yaw = 0, o = {}) { add('bodies', { name, pose, at, yaw, tag, ...o }); return b; },
  };
  return b;
}
