// The wind-glider ferrets of the parasol island (README §4): they creep round to windward, crouch, and glide down the wind for up to 15 m at one's
// ankles. Against the wind they are slow and cannot glide at all. No fight: one steps aside, keeps to windward, or a tree in between. No drawing.
import { ISLE, RUIN, STONES, TREES, WALK, share } from './island-rules.js';

export const WIND = { x: 0.924, z: -0.383 }; // where it blows to: from the west-south-west, as on the whole floor (map.yaml)
export const FERRET = {
  sight: 25, hear: 34, keen: 1.25, // metres; hear: someone who runs; keen: as many times further when one carries the shard
  lose: 42, pace: 7.6, against: 0.42, // m/s down the wind, and what is left of it straight against the wind
  near: 4.5, reach: 14, cone: 0.6, // from how near to how far it takes off; cone: least cosine between its course and the wind
  alert: 0.8, crouch: 0.9, aim: 0.45, glide: 15, flight: 17, bite: 0.95, rest: 3.2, tumble: 3.6, gain: 24, brake: 34, slide: 62, // seconds; aim: when the spot it will leap at is settled; glide: metres; flight: m/s; bite: metres; gain, brake, slide: m/s²
  stun: 1.1, bites: 3, heal: 25 // so many bites within `heal` seconds of each other drive one back to the stone
};
const local = (x, z) => ({ x: ISLE.x + x, z: ISLE.z + z });
export const HOMES = [local(-80, 20), local(-62, -8), local(-46, 16), local(-24, -14), local(-12, 22), local(4, -4)];
/** Here no ferret comes: at the stone, and in the ruin, where the columns break the wind. */
export const HAVENS = [{ x: STONES[1].arrive[0], z: STONES[1].arrive[1], r: 11 }, { x: RUIN.x, z: RUIN.z, r: RUIN.r + 2.5 }];
export const safe = (x, z, more = 0) => HAVENS.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + more);
const TRUNKS = TREES.filter((t) => t.size >= 0.4).map((t) => ({ x: t.x, z: t.z, r: 0.8 * t.size + 0.15 }));
/** Is a trunk or a haven in the way from a to b? */
export function barred(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
  for (const t of TRUNKS) { const k = Math.min(1, Math.max(0, ((t.x - ax) * dx + (t.z - az) * dz) / L2)); if (Math.hypot(t.x - ax - dx * k, t.z - az - dz * k) < t.r + 0.25) return true; }
  return false;
}
const turn = (from, to, most) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + Math.min(most, Math.max(-most, d)); };

/** player: {x, z, vx, vz}. update() gives 'alert', 'crouch', 'miss', 'bite', 'driven' or null, and `by`: who it was. */
export function createFerrets(homes = HOMES) {
  let t = 0, bites = 0, since = 0, stun = 0, by = null;
  const all = homes.map((h, id) => ({ id, home: h, x: h.x, z: h.z, yaw: id * 1.7, speed: 0, up: 0, state: 'graze', t: 0, at: { ...h }, dir: { x: 0, z: 0 }, gone: 0, side: id % 2 ? 1 : -1, cool: 0 }));
  const set = (f, state) => { f.state = state; f.t = 0; };
  function push(f) { // round trunks, off the havens and the rim
    for (const o of TRUNKS) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz); if (d < o.r && d > 1e-6) { f.x = o.x + dx / d * o.r; f.z = o.z + dz / d * o.r; } }
    for (const h of HAVENS) { const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz); if (d < h.r && d > 1e-6) { f.x = h.x + dx / d * h.r; f.z = h.z + dz / d * h.r; } }
    const s = share(f.x, f.z), most = WALK - 0.03; if (s > most) { f.x = ISLE.x + (f.x - ISLE.x) * most / s; f.z = ISLE.z + (f.z - ISLE.z) * most / s; }
  }
  /** Runs on by itself, slower and slower. */
  function coast(f, dt, dir, brake) { f.speed = Math.max(0, f.speed - brake * dt); if (f.speed > 0) { f.x += dir.x * f.speed * dt; f.z += dir.z * f.speed * dt; push(f); } }
  const ahead = (f) => ({ x: Math.sin(f.yaw), z: Math.cos(f.yaw) });
  function run(f, x, z, dt, pace = FERRET.pace) {
    let dx = x - f.x, dz = z - f.z; const d = Math.hypot(dx, dz); if (d < 0.3 || d < 1.2 && f.speed < 0.2 && pace < 3) { coast(f, dt, ahead(f), 8); return true; } dx /= d; dz /= d;
    for (const o of TRUNKS) { const ox = o.x - f.x, oz = o.z - f.z, along = ox * dx + oz * dz; if (along > 0 && along < 3 && along < d) { const off = ox * dz - oz * dx; if (Math.abs(off) < o.r + 0.4) { const s = off > 0 ? 1 : -1, k = 0.9; dx -= dz * s * k; dz += (x - f.x) / d * s * k; const n = Math.hypot(dx, dz); dx /= n; dz /= n; break; } } }
    const w = dx * WIND.x + dz * WIND.z, top = Math.min(d / dt, 0.4 + 5 * d, pace * (w >= 0 ? 1 : 1 + (1 - FERRET.against) * w)), v = f.speed + Math.min(FERRET.gain * dt, Math.max(-FERRET.brake * dt, top - f.speed));
    f.x += dx * v * dt; f.z += dz * v * dt; f.speed = v; f.yaw = turn(f.yaw, Math.atan2(dx, dz), 9 * dt); push(f); return false;
  }
  /** Where it will meet one who goes on as now, seen from the ferret, if it takes off in `wait` seconds; and how far that is. */
  const meet = (dx, dz, p, wait) => { let ax = dx, az = dz, n = Math.hypot(dx, dz) || 1; for (let i = 0; i < 6; i++) { const T = wait + n / FERRET.flight; ax = dx + p.vx * T; az = dz + p.vz * T; n = Math.min(60, Math.hypot(ax, az)) || 1; } return [ax, az, n]; };
  const others = (f) => all.some((o) => o !== f && (o.state === 'crouch' || o.state === 'glide')); // one at a time
  function step(f, dt, p, carrying) {
    f.t += dt; f.cool = Math.max(0, f.cool - dt); const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz), v = Math.hypot(p.vx, p.vz), keen = carrying ? FERRET.keen : 1, hidden = safe(p.x, p.z, -0.5);
    switch (f.state) {
      case 'graze': {
        if (!hidden && f.cool === 0 && (d < FERRET.sight * keen || v > 6 && d < FERRET.hear * keen)) { set(f, 'alert'); return 'alert'; }
        if (run(f, f.at.x, f.at.z, dt, 1.6) && f.t > 3.5) { const a = f.id * 2.1 + t * 0.37, r = 2 + 3.5 * Math.abs(Math.sin(t * 0.21 + f.id)); f.at = { x: f.home.x + Math.cos(a) * r, z: f.home.z + Math.sin(a) * r }; f.t = 0; } return null;
      }
      case 'alert': coast(f, dt, ahead(f), FERRET.brake); f.yaw = turn(f.yaw, Math.atan2(dx, dz), 6 * dt); if (f.t > FERRET.alert) { set(f, 'stalk'); f.gone = 0; } return null;
      case 'stalk': {
        f.gone = hidden || d > FERRET.lose ? f.gone + dt : 0; if (f.gone > 2.5) { set(f, 'graze'); f.at = { ...f.home }; f.cool = 3; return null; }
        const [mx, mz, m] = meet(dx, dz, p, FERRET.crouch), w = (mx * WIND.x + mz * WIND.z) / m; // what counts is where they will meet, not where one is now: so it can lie in wait ahead of one who runs
        if (!hidden && m > FERRET.near && m < FERRET.reach && d < FERRET.glide + 3 && w > FERRET.cone + 0.06 && !others(f) && !barred(f.x, f.z, f.x + mx, f.z + mz)) { set(f, 'crouch'); f.run = ahead(f); return 'crouch'; }
        const a = f.side * (0.12 + 0.42 * Math.abs(Math.sin(t * 0.6 + f.id * 1.3))), c = Math.cos(a), s = Math.sin(a), r = 8; // a place to windward of the player, now a little left, now a little right
        run(f, p.x + p.vx - (WIND.x * c - WIND.z * s) * r, p.z + p.vz - (WIND.x * s + WIND.z * c) * r, dt); return null;
      }
      case 'crouch': {
        coast(f, dt, f.run, FERRET.brake);
        if (hidden || d > FERRET.glide + 4) { set(f, 'stalk'); return null; }
        if (f.t < FERRET.aim) { // until now it follows one with its eyes; then the spot is settled, where one would be if one just went on
          const [ax, az, n] = meet(dx, dz, p, FERRET.crouch - FERRET.aim); f.dir = { x: ax / n, z: az / n }; f.yaw = turn(f.yaw, Math.atan2(ax, az), 7 * dt); return null;
        }
        if (f.t < FERRET.crouch) return null;
        if (f.dir.x * WIND.x + f.dir.z * WIND.z < FERRET.cone) { set(f, 'stalk'); return null; } // one has got out of the wind's way: no take-off
        f.yaw = Math.atan2(f.dir.x, f.dir.z); f.flown = 0; f.speed = FERRET.flight; set(f, 'glide'); return null;
      }
      case 'glide': {
        const parts = Math.ceil(FERRET.flight * dt / 0.3); for (let i = 0; i < parts; i++) {
          const s = FERRET.flight * dt / parts; f.x += f.dir.x * s; f.z += f.dir.z * s; f.flown += s; f.up = Math.sin(Math.PI * Math.min(1, f.flown / FERRET.glide)) * 1.15;
          if (stun === 0 && !safe(p.x, p.z) && Math.hypot(p.x - f.x, p.z - f.z) < FERRET.bite) { f.up = 0; f.hit = false; f.speed = 7; f.long = FERRET.rest; set(f, 'rest'); return 'bite'; }
          const hit = TRUNKS.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < o.r); if (hit || f.flown >= FERRET.glide || safe(f.x, f.z) || share(f.x, f.z) > WALK - 0.03) { f.up = 0; f.hit = hit; if (hit) { f.speed = 3.5; f.dir = { x: -f.dir.x, z: -f.dir.z }; } f.long = hit ? FERRET.tumble : FERRET.rest; f.side = -f.side; push(f); set(f, 'rest'); return 'miss'; }
        } return null;
      }
      case 'rest': coast(f, dt, f.dir, f.hit ? 9 : FERRET.slide); if (f.t > f.long) set(f, 'stalk'); return null;
    }
  }
  return {
    all, get t() { return t; }, get bites() { return bites; }, get stun() { return stun; }, get by() { return by; }, get hunting() { return all.filter((f) => f.state !== 'graze').length; },
    calm() { bites = 0; stun = 0; for (const f of all) { f.x = f.home.x; f.z = f.home.z; f.up = f.speed = 0; f.at = { ...f.home }; f.cool = 2; set(f, 'graze'); } },
    update(dt, p, { carrying = false } = {}) {
      t += dt; since += dt; stun = Math.max(0, stun - dt); if (bites && since > FERRET.heal) bites = 0; let event = null;
      for (const f of all) { const e = step(f, dt, p, carrying); if (e && (event !== 'bite' || e === 'bite')) { event = e; by = f; } }
      if (event === 'bite') { bites++; since = 0; stun = FERRET.stun; if (bites >= FERRET.bites) { bites = 0; return 'driven'; } } return event;
    }
  };
}
