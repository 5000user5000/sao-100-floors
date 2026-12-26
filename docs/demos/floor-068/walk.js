// Walks the plan: floors over floors, walls, ledges, falls, lifts, sight, and short ways round things · MIT · AI-assisted · @5000user5000
import { archHeight } from './level/plan.js';

const { abs, atan2, ceil, floor, hypot, max, min, sqrt, PI } = Math, TAU = PI * 2;

export const STEP = 0.55;      // how high a foot is lifted without thinking
export const GRAVITY = 21;

export function createWalk({ floors, solids, doors = [], parts = [] }, { cell = 4 } = {}) {
  const grid = new Map(), shut = new Set(), movers = [];
  const key = (i, k) => (i + 512) * 2048 + k + 512;
  const room = k => { let r = grid.get(k); if (!r) grid.set(k, r = { f: [], s: [], vaults: [] }); return r; };
  const extent = o => o.r1 != null ? [o.r1, o.r1] : o.r != null ? [o.r, o.r] : [abs(o.c) * o.hx + abs(o.s) * o.hz, abs(o.s) * o.hx + abs(o.c) * o.hz];
  const enter = (list, o) => {
    const [ex, ez] = extent(o);
    for (let i = floor((o.x - ex - 0.6) / cell); i <= floor((o.x + ex + 0.6) / cell); i++) for (let k = floor((o.z - ez - 0.6) / cell); k <= floor((o.z + ez + 0.6) / cell); k++) room(key(i, k))[list].push(o);
    return o;
  };
  for (const f of floors) enter('f', f);
  for (const s of solids) enter('s', s);
  // Vaults have no walkable floor above them. Only the camera needs their curved underside.
  for (const p of parts) if (p.k === 'vault' && !p.holes?.length) {
    const [x0, z0, x1, z1] = p.r;
    enter('vaults', { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, c: 1, s: 0, y: p.y, rise: p.rise });
  }
  for (const d of doors) { const s = { x: d.at[0], z: d.at[2], hx: d.size[0] / 2, hz: (d.size[2] ?? 0.3) / 2, y0: d.at[1], y1: d.at[1] + d.size[1], c: Math.cos(d.yaw), s: Math.sin(d.yaw), gate: d.id }; enter('s', s); if (!d.open) shut.add(d.id); }
  const none = { f: [], s: [], vaults: [] }, near = (x, z) => grid.get(key(floor(x / cell), floor(z / cell))) ?? none;
  const passes = s => s.gate && !shut.has(s.gate);
  let hunting = false; // A solid marked `foes` holds them where they are posted. The traveller, sight and arrows go through.

  // The highest surface of one floor at a point, no higher than `limit`. A spiral can pass over the same point more than once.
  function under(f, x, z, limit) {
    const dx = x - f.x, dz = z - f.z;
    if (f.r1 != null) {
      const d = dx * dx + dz * dz; if (d > f.r1 * f.r1 || d < f.r0 * f.r0) return -Infinity;
      const whole = f.a1 - f.a0; if (whole >= TAU - 1e-6 && f.y0 === f.y1) return f.y0 <= limit ? f.y0 : -Infinity;
      let a = atan2(dx, dz), best = -Infinity; const lo = min(f.a0, f.a1) - 0.02, hi = max(f.a0, f.a1) + 0.02;
      a += ceil((lo - a) / TAU) * TAU;
      for (; a <= hi; a += TAU) { const h = f.y0 + (f.y1 - f.y0) * min(1, max(0, (a - f.a0) / whole)); if (h <= limit && h > best) best = h; }
      return best;
    }
    const lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c;
    if (abs(lx) > f.hx + 1e-4 || abs(lz) > f.hz + 1e-4) return -Infinity; // Two halves of a roof meet along a line.
    if (f.high) { const h = f.high(x, z); return h <= limit ? h : -Infinity; }
    const h = f.y0 === f.y1 ? f.y0 : f.y0 + (f.y1 - f.y0) * (lz / f.hz * 0.5 + 0.5);
    return h <= limit ? h : -Infinity;
  }
  const covers = (s, x, z, pad = 0) => { const dx = x - s.x, dz = z - s.z; return s.r != null ? dx * dx + dz * dz <= (s.r + pad) ** 2 : abs(dx * s.c - dz * s.s) <= s.hx + pad && abs(dx * s.s + dz * s.c) <= s.hz + pad; };

  // What a foot at height `y` would stand on.
  const footing = { y: -Infinity, floor: null, mover: null };
  function floorAt(x, z, y, up = STEP) {
    const r = near(x, z), limit = y + up; footing.y = -Infinity; footing.floor = footing.mover = null;
    for (const f of r.f) { const h = under(f, x, z, limit); if (h > footing.y) { footing.y = h; footing.floor = f; } }
    for (const s of r.s) if (!s.low && !s.foes && s.y1 <= limit && s.y1 > footing.y && !passes(s) && covers(s, x, z)) { footing.y = s.y1; footing.floor = s; }
    // A lift parked flush with the landing must still register its passenger.
    for (const m of movers) if (m.y <= limit && m.y >= footing.y && covers(m, x, z)) {
      const raised = m.treadHeight && hypot(x - m.x, z - m.z) < m.treadRadius;
      footing.y = m.y + (raised ? m.treadHeight : 0);
      footing.floor = m; footing.mover = m;
    }
    return footing;
  }
  // The lowest thing overhead.
  function ceilingAt(x, z, y) {
    const r = near(x, z); let best = Infinity;
    for (const f of r.f) { let top = under(f, x, z, Infinity); while (top > -Infinity) { const low = top - f.t; if (low > y && low < best) best = low; top = f.r1 != null ? under(f, x, z, top - 0.01) : -Infinity; } }
    for (const s of r.s) if (!s.low && !s.foes && s.y0 > y && s.y0 < best && !passes(s) && covers(s, x, z)) best = s.y0;
    return best;
  }

  // Push a round body out of whatever it overlaps. Returns false when it is still stuck.
  const out = { x: 0, z: 0 };
  function clear(x, z, radius, feet, head) {
    out.x = x; out.z = z;
    for (let pass = 0; pass < 5; pass++) {
      let hit = false;
      for (const s of near(out.x, out.z).s) {
        if (s.y1 <= feet + STEP || s.y0 >= head || s.foes && !hunting || passes(s)) continue;
        const dx = out.x - s.x, dz = out.z - s.z;
        if (s.r != null) { const d = hypot(dx, dz), over = s.r + radius - d; if (over > 1e-4) { const k = d > 1e-4 ? over / d : 0; out.x += d > 1e-4 ? dx * k : over; out.z += dz * k; hit = true; } continue; }
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = max(-s.hx, min(s.hx, lx)), qz = max(-s.hz, min(s.hz, lz)); let px = lx - qx, pz = lz - qz;
        const d = hypot(px, pz);
        if (d >= radius - 1e-4) continue;
        if (d > 1e-5) { const k = (radius - d) / d; px *= k; pz *= k; }
        else { const ox = s.hx - abs(lx), oz = s.hz - abs(lz); if (ox < oz) { px = (lx < 0 ? -1 : 1) * (ox + radius); pz = 0; } else { pz = (lz < 0 ? -1 : 1) * (oz + radius); px = 0; } }
        out.x += px * s.c + pz * s.s; out.z += -px * s.s + pz * s.c; hit = true;
      }
      if (!hit) return true;
    }
    return false;
  }
  // A floor at chest height is a wall too: the side of a stair, a quay, a stage.
  function ledgeAhead(x, z, feet, head) {
    for (const f of near(x, z).f) { let top = under(f, x, z, head + f.t); while (top > feet + STEP) { if (top - f.t < head) return true; top = f.r1 != null ? under(f, x, z, top - 0.01) : -Infinity; } }
    for (const m of movers) if (m.y > feet + STEP && m.y - (m.t ?? 0.3) < head && covers(m, x, z)) return true;
    return false;
  }

  // Is there room for this body to stand here? A step up can put a head into the floor above.
  function fits(b, x, y, z) { const head = y + (b.tall ?? 1.7); return clear(x, z, b.radius, y, head) && hypot(out.x - x, out.z - z) < 0.02 && !ledgeAhead(x, z, y, head); }
  // A fall can end inside something. Then the nearest open spot on the same side of every wall will do.
  function free(b) {
    const p = b.pos; if (b.air || fits(b, p.x, p.y, p.z)) return false;
    for (let r = 0.1; r < 2; r += 0.1) for (let k = 0; k < 16; k++) {
      const x = p.x + Math.sin(k * TAU / 16) * r, z = p.z + Math.cos(k * TAU / 16) * r, y = floorAt(x, z, p.y).y;
      if (p.y - y > 3 || !fits(b, x, y, z) || ray(p.x, p.y + 1, p.z, x, max(y, p.y) + 1, z) < 1) continue;
      p.x = x; p.y = y; p.z = z; return true;
    }
    return false;
  }

  // Bodies are { pos, radius, tall, vy, air, peak }. `drop` is how deep a step down they accept.
  function nudge(b, dx, dz, drop) {
    const p = b.pos, feet = p.y, head = feet + (b.tall ?? 1.7);
    if (!clear(p.x + dx, p.z + dz, b.radius, feet, head)) return false;
    let { x, z } = out;
    if (ledgeAhead(x, z, feet, head)) return false;
    if (drop < Infinity || !b.air) { const g = floorAt(x, z, feet).y; if (drop < Infinity && feet - g > drop) return false;
      // One step higher the head is somewhere else: slide off whatever is beside it, and never up into what is over it.
      if (!b.air && g > feet + 1e-3) { if (!clear(x, z, b.radius, g, g + head - feet) || ledgeAhead(out.x, out.z, g, g + head - feet)) return false; ({ x, z } = out); }
      if (!b.air && g >= feet - 0.62) p.y = g; else if (!b.air) { b.air = true; b.peak = feet; b.vy = 0; } }
    p.x = x; p.z = z; return true;
  }
  function slide(b, dx, dz, drop = Infinity) { hunting = !!b.foe; const went = shift(b, dx, dz, drop); hunting = false; return went; }
  function shift(b, dx, dz, drop) {
    const far = hypot(dx, dz); if (far < 1e-6) return 0;
    const n = max(1, ceil(far / max(0.12, b.radius * 0.6))), x0 = b.pos.x, z0 = b.pos.z; dx /= n; dz /= n;
    for (let i = 0; i < n; i++) if (!nudge(b, dx, dz, drop) && !(abs(dx) > abs(dz) ? nudge(b, dx, 0, drop) || nudge(b, 0, dz, drop) : nudge(b, 0, dz, drop) || nudge(b, dx, 0, drop))) break;
    const went = hypot(b.pos.x - x0, b.pos.z - z0); if (went < 1e-4) free(b);
    return went;
  }
  // Fall, or stand. Returns how far the body fell when it lands, otherwise 0.
  function settle(b, dt) {
    const p = b.pos;
    if (!b.air) {
      const g = floorAt(p.x, p.z, p.y), m = g.mover;
      if (g.y > p.y - 0.62) { p.y = g.y; b.on = g.floor; b.mover = m; return 0; }
      b.air = true; b.peak = p.y; b.vy = 0;
    }
    const before = p.y; b.vy = max(-34, (b.vy ?? 0) - GRAVITY * dt); p.y += b.vy * dt; b.peak = max(b.peak ?? before, p.y); b.on = b.mover = null;
    const g = floorAt(p.x, p.z, before, 0.05);
    if (b.vy <= 0 && p.y <= g.y) { p.y = g.y; b.air = false; b.vy = 0; b.on = g.floor; b.mover = g.mover; const fell = b.peak - g.y; b.peak = g.y; return max(0.001, fell); }
    if (b.vy > 0) { const roof = ceilingAt(p.x, p.z, before + 0.5); if (p.y + (b.tall ?? 1.7) > roof) { p.y = max(before, roof - (b.tall ?? 1.7)); b.vy = 0; } }
    return 0;
  }

  // ---- sight and the camera ----
  let stamp = 0; const seen = new WeakMap();
  function ray(ax, ay, az, bx, by, bz, { pad = 0, low = false, crest = false } = {}) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, flat = hypot(dx, dz), id = ++stamp; let best = 1;
    const slab = (o, d, lo, hi, span) => { if (abs(d) < 1e-9) return o >= lo && o <= hi; let a = (lo - o) / d, b = (hi - o) / d; if (a > b) [a, b] = [b, a]; span[0] = max(span[0], a); span[1] = min(span[1], b); return span[0] <= span[1]; };
    const test = r => {
      if (crest) for (const v of r.vaults) {
        if (ay >= v.y + v.rise || max(ay, by) < v.y - 0.42 || seen.get(v) === id) continue;
        seen.set(v, id);
        const span = [0, best], ox = ax - v.x, oz = az - v.z;
        if (!slab(ox, dx, -v.hx, v.hx, span) || !slab(oz, dz, -v.hz, v.hz, span)) continue;
        // Match the crossed arches in mason.vault, allowing for the ribs and boss below them.
        const n = max(1, ceil((span[1] - span[0]) * hypot(flat, dy) / 0.15));
        for (let i = 0; i <= n; i++) {
          const t = span[0] + (span[1] - span[0]) * i / n;
          const h = max(archHeight(ox + dx * t, v.hx * 2, v.rise), archHeight(oz + dz * t, v.hz * 2, v.rise));
          if (ay + dy * t >= v.y + h - 0.42) { best = t; break; }
        }
      }
      for (const s of r.s) {
        if (seen.get(s) === id) continue; seen.set(s, id);
        if (s.foes || s.low && !low && !(crest && s.crest) || passes(s)) continue;
        const ox = ax - s.x, oz = az - s.z, span = [0, best];
        if (!slab(ay, dy, s.y0 - pad, s.y1 + pad, span)) continue;
        if (s.r != null) {
          const a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - (s.r + pad) ** 2; if (c < 0 && span[0] === 0) continue;
          const q = b * b - a * c; if (a < 1e-9 || q < 0) continue;
          const t0 = (-b - sqrt(q)) / a, t1 = (-b + sqrt(q)) / a; if (max(t0, span[0]) <= min(t1, span[1])) best = min(best, max(t0, span[0], 0));
        } else {
          const lx = ox * s.c - oz * s.s, lz = ox * s.s + oz * s.c, vx = dx * s.c - dz * s.s, vz = dx * s.s + dz * s.c;
          if (!slab(lx, vx, -s.hx - pad, s.hx + pad, span) || !slab(lz, vz, -s.hz - pad, s.hz + pad, span)) continue;
          if (span[0] > 0) best = min(best, span[0]);
        }
      }
      for (const f of r.f) {
        if (seen.get(f) === id) continue; seen.set(f, id);
        if (f.r1 != null || f.high) {
          const len = hypot(flat, dy), n = ceil(len * best / 0.35); let was = false;
          for (let i = 0; i <= n; i++) { const t = i / n * best, y = ay + dy * t, top = under(f, ax + dx * t, az + dz * t, y + f.t + pad); const within = top > y - pad; if (within && i && !was) { best = t; break; } if (!i) was = within; else if (!within) was = false; }
          continue;
        }
        const ox = ax - f.x, oz = az - f.z, lx = ox * f.c - oz * f.s, lz = ox * f.s + oz * f.c, vx = dx * f.c - dz * f.s, vz = dx * f.s + dz * f.c, span = [0, best];
        if (!slab(lx, vx, -f.hx, f.hx, span) || !slab(lz, vz, -f.hz, f.hz, span)) continue;
        const rise = (f.y1 - f.y0) / (2 * f.hz), over = t => ay + dy * t - (f.y0 + rise * (lz + vz * t + f.hz)), d0 = over(span[0]), d1 = over(span[1]);
        if (d0 >= pad && d1 < pad) best = min(best, span[0] + (span[1] - span[0]) * (d0 - pad) / (d0 - d1 || 1));
        else if (d0 <= -f.t - pad && d1 > -f.t - pad) best = min(best, span[0] + (span[1] - span[0]) * (d0 + f.t + pad) / (d0 - d1 || 1));
        else if (d0 < pad && d0 > -f.t - pad && span[0] > 0) best = min(best, span[0]);
      }
    };
    // Visit the cells under the line in order.
    let i = floor(ax / cell), k = floor(az / cell); const i1 = floor(bx / cell), k1 = floor(bz / cell), si = dx > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1;
    let ti = dx ? ((i + (si > 0 ? 1 : 0)) * cell - ax) / dx : Infinity, tk = dz ? ((k + (sk > 0 ? 1 : 0)) * cell - az) / dz : Infinity;
    const wi = dx ? cell / abs(dx) : Infinity, wk = dz ? cell / abs(dz) : Infinity;
    for (let guard = 0; guard < 400; guard++) {
      const r = grid.get(key(i, k)); if (r) test(r);
      if (i === i1 && k === k1 || min(ti, tk) > best) break;
      if (ti < tk) { ti += wi; i += si; } else { tk += wk; k += sk; }
    }
    return best;
  }
  const sees = (a, b, ha = 1.5, hb = 1.2) => ray(a.x, a.y + ha, a.z, b.x, b.y + hb, b.z) >= 1;

  // ---- short ways round ----
  const GAP = 0.9, links = new Map(), spot = (x, y, z) => { const i = Math.round(x / GAP), k = Math.round(z / GAP); return { i, k, y, id: ((i + 512) * 1024 + k + 512) * 128 + (Math.round(y / 1.1) + 60) }; };
  const wide = 0.42, probe = { pos: { x: 0, y: 0, z: 0 }, radius: wide, tall: 1.75, air: false };
  // Where a body ends up when it tries to walk from one grid point to the next. Null when it cannot.
  function stride(from, i, k, drop = 1) { hunting = true; const to = tread(from, i, k, drop); hunting = false; return to; }
  function tread(from, i, k, drop) {
    const p = probe.pos, x = i * GAP, z = k * GAP; p.x = from.i * GAP; p.y = from.y; p.z = from.k * GAP; probe.air = false;
    for (let n = 0; n < 3; n++) {
      const dx = (x - p.x) / (3 - n), dz = (z - p.z) / (3 - n), feet = p.y, head = feet + probe.tall;
      if (!clear(p.x + dx, p.z + dz, wide, feet, head) || hypot(out.x - p.x - dx, out.z - p.z - dz) > 0.28 || ledgeAhead(out.x, out.z, feet, head)) return null;
      const g = floorAt(out.x, out.z, feet).y; if (feet - g > drop) return null;
      p.x = out.x; p.z = out.z; p.y = g;
    }
    return hypot(p.x - x, p.z - z) < 0.45 ? spot(x, p.y, z) : null;
  }
  function neighbours(n) {
    let list = links.get(n.id);
    if (!list) { list = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = stride(n, n.i + a, n.k + b); if (m) list.push(m); } links.set(n.id, list); }
    return list;
  }
  function ground(p) { const s = spot(p.x, p.y, p.z); let best = null, gap = Infinity; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = (s.i + a) * GAP, z = (s.k + b) * GAP, g = floorAt(x, z, p.y).y, d = hypot(x - p.x, z - p.z); if (abs(g - p.y) < 1 && d < gap && clear(x, z, wide * 0.8, g, g + 1.7) && hypot(out.x - x, out.z - z) < 0.3) { best = spot(x, g, z); gap = d; } } return best; }
  function path(from, to, limit = 700) {
    const a = ground(from), b = ground(to); if (!a || !b) return null;
    const open = [a], cost = new Map([[a.id, 0]]), back = new Map(), guess = n => hypot(n.i - b.i, n.k - b.k) + abs(n.y - b.y) * 0.4, rank = new Map([[a.id, guess(a)]]);
    for (let turn = 0; open.length && turn < limit; turn++) {
      let m = 0; for (let i = 1; i < open.length; i++) if (rank.get(open[i].id) < rank.get(open[m].id)) m = i;
      const n = open[m]; open[m] = open.at(-1); open.pop();
      if (n.i === b.i && n.k === b.k && abs(n.y - b.y) < 1.2) { const way = []; for (let q = n; q; q = back.get(q.id)) way.push({ x: q.i * GAP, y: q.y, z: q.k * GAP }); return way.reverse(); }
      for (const q of neighbours(n)) { const c = cost.get(n.id) + hypot(q.i - n.i, q.k - n.k); if (c < (cost.get(q.id) ?? Infinity)) { if (!cost.has(q.id)) open.push(q); cost.set(q.id, c); rank.set(q.id, c + guess(q)); back.set(q.id, n); } }
    }
    return null;
  }
  // Can a body walk straight from here to there?
  function straight(a, b, radius = 0.42, drop = 1) { hunting = true; const yes = direct(a, b, radius, drop); hunting = false; return yes; }
  function direct(a, b, radius, drop) {
    const far = hypot(b.x - a.x, b.z - a.z), n = ceil(far / 0.6); let y = a.y;
    for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (!clear(x, z, radius, y, y + 1.6) || hypot(out.x - x, out.z - z) > 0.06 || ledgeAhead(x, z, y, y + 1.6)) return false; const g = floorAt(x, z, y).y; if (y - g > drop) return false; y = g; }
    return abs(y - b.y) < 1.4;
  }

  return {
    grid, movers, shut, floorAt, ceilingAt, slide, settle, ray, sees, path, straight, neighbours, ground, spot, GAP,
    free: (x, y, z, r = 0.4, h = 1.7) => clear(x, z, r, y, y + h) && hypot(out.x - x, out.z - z) < 0.02 && !ledgeAhead(x, z, y, y + h),
    gate(id, open) { if (open === shut.has(id)) { open ? shut.delete(id) : shut.add(id); links.clear(); } },
    // A floor that moves: { x, z, hx, hz, c, s, y, t }.
    mover(m) { movers.push(Object.assign({ c: 1, s: 0, t: 0.3 }, m)); return movers.at(-1); },
    solid(s) { return enter('s', s); },
  };
}
