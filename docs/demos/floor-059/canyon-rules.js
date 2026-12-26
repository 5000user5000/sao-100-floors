// The Shear-Wind Canyon west of the Quiet Elm, outside Danac: its course, the wind that is squeezed through it, the obsidian beetles and the shear-wing
// hawks. No drawing here, nothing random. Metres and seconds, x east, z south, the town's coordinates (not map.yaml's scale).
// Inwards one has the wind against one; outwards it helps, but then the hawks are after what one carries. There is no fight.
import { MOUTH } from './danac-outside.js';

export const CANYON = {
  path: [[0, 0], [-32, -12], [-64, 8], [-100, -4], [-132, 18], [-166, 28], [-198, 42]].map(([x, z]) => [x + MOUTH.x, z + MOUTH.z]),
  push: 9.5, drag: 0.62, // m/s of a full gust; what is left of one's own pace in it
  gust: { calm: 4.6, warn: 1.4, blow: 4.4 }, base: 0.12, // strength between the gusts
  // s: metres along the course, side: 1 = left hand going in (south), −1 = right hand. Behind a rock there is no wind.
  rocks: [[22, 1], [43, -1], [63, 1], [86, -1], [106, 1], [126, -1], [148, 1], [168, -1], [188, 1]].map(([s, side]) => ({ s, side })),
  eaves: [[6, 1], [37, 1], [78, -1], [118, 1], [160, 1], [198, -1]].map(([s, side]) => ({ s, side })), // overhanging rock: a hawk sees nothing below it
  necks: [68, 131, 173], // here a beetle fills the way
  shards: [[50, 1], [96, 1], [140, -1], [181, 1], [205, 1], [214, -1]].map(([s, side]) => ({ s, side })),
  nest: 211
};
const P = CANYON.path, L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1]));
CANYON.length = L.reduce((a, b) => a + b, 0);
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The course, rounded at the corners, as points a metre apart: x, z and the direction inwards. */
const LINE = (() => {
  const raw = []; let i = 0, used = 0;
  for (let s = 0; s <= CANYON.length; s++) { while (i < L.length - 1 && s - used > L[i]) used += L[i++]; const k = Math.min(1, (s - used) / L[i]); raw.push([P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k]); }
  const soft = raw.map((_, n) => { let x = 0, z = 0, w = 0; for (let k = -9; k <= 9; k++) { const q = raw[Math.min(raw.length - 1, Math.max(0, n + k))], g = 10 - Math.abs(k); x += q[0] * g; z += q[1] * g; w += g; } return [x / w, z / w]; });
  return soft.map((q, n) => { const a = soft[Math.max(0, n - 1)], b = soft[Math.min(soft.length - 1, n + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: q[0], z: q[1], tx: (b[0] - a[0]) / d, tz: (b[1] - a[1]) / d }; });
})();
/** Half the width of the floor at s: narrow at the beetles, wide at both ends. */
export const halfWidth = (s) => { let w = 5.4 + 0.9 * Math.sin(s * 0.13) + 0.5 * Math.sin(s * 0.31 + 2); for (const n of CANYON.necks) w = Math.min(w, 2.1 + 3.6 * ease(1.5, 9, Math.abs(s - n))); return w + 7.5 * ease(196, 208, s) + 2.5 * ease(12, 0, s); };
/** Place at s metres along the course, `side` metres to the left of someone going in. */
export function placeAt(s, side = 0) { const k = Math.min(LINE.length - 1.001, Math.max(0, s)), i = Math.floor(k), f = k - i, a = LINE[i], b = LINE[i + 1], tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f; return { x: a.x + (b.x - a.x) * f + tz * side, z: a.z + (b.z - a.z) * f - tx * side, tx, tz }; }
/** Where (x, z) is along the course: s, and side metres to the left. */
export function locate(x, z) {
  let best = 0, d = 1e9; for (let i = 0; i < LINE.length; i += 4) { const e = (LINE[i].x - x) ** 2 + (LINE[i].z - z) ** 2; if (e < d) { d = e; best = i; } }
  const from = Math.max(0, best - 4), to = Math.min(LINE.length - 1, best + 4); for (let i = from; i <= to; i++) { const e = (LINE[i].x - x) ** 2 + (LINE[i].z - z) ** 2; if (e < d) { d = e; best = i; } }
  const q = LINE[best], ax = x - q.x, az = z - q.z; return { s: Math.min(CANYON.length, Math.max(0, best + ax * q.tx + az * q.tz)), side: ax * q.tz - az * q.tx, d: Math.sqrt(d), tx: q.tx, tz: q.tz };
}
for (const r of CANYON.rocks) { r.off = r.side * (halfWidth(r.s) - 1.7); Object.assign(r, placeAt(r.s, r.off)); r.r = 1.5; }
for (const c of [...CANYON.eaves, ...CANYON.shards]) Object.assign(c, placeAt(c.s, c.side * (halfWidth(c.s) - 1.6)));

export function gustAt(t) {
  const { calm, warn, blow } = CANYON.gust, all = calm + warn + blow, k = ((t % all) + all) % all;
  return k < calm ? { power: CANYON.base, phase: 'calm', left: calm - k } : k < calm + warn ? { power: CANYON.base + 0.25 * (k - calm) / warn, phase: 'warn', left: calm + warn - k } : { power: Math.min(1, (k - calm - warn) / 0.35 + 0.35, (all - k) / 0.5 + CANYON.base), phase: 'blow', left: all - k };
}
/** Out of the wind: close behind a rock on the side of the town, or under an overhang, whose foot stands out into the wind. */
export const inLee = (at) => underEave(at) || CANYON.rocks.some((r) => r.s - at.s > -0.6 && r.s - at.s < 6 && Math.abs(at.side - r.off) < 2);
export const underEave = (at) => CANYON.eaves.some((e) => Math.abs(at.s - e.s) < 4 && at.side * e.side > 0.3);
export function windAt(x, z, t) { const at = locate(x, z), g = gustAt(t), fade = ease(0, 10, at.s) * (1 - 0.7 * ease(200, 210, at.s)); return { x: -at.tx, z: -at.tz, power: inLee(at) ? 0 : g.power * fade }; }

export const BEETLE = { hear: 9, rise: 0.5, up: 2.6, over: 9, tired: 1.2 };
export const HAWK = { notice: 1.5, dive: 1.5 };
export function createCanyon() {
  let t = 0, bare = 0, dive = null, carrying = false;
  // A beetle: 'low' (clamped to the ground) → 'up' (rears to listen) → 'low', or, if a gust gets under the shell, 'over' → 'gone' (digs itself in)
  const beetles = CANYON.necks.map((s) => ({ s, ...placeAt(s), state: 'low', since: 0 }));
  return {
    beetles, get t() { return t; }, get carrying() { return carrying; }, get dive() { return dive; }, get bare() { return bare; },
    take() { carrying = true; bare = 0; dive = null; }, shut: (at) => beetles.find((b) => (b.state === 'low' || b.state === 'up') && Math.abs(at.s - b.s) < 1.75),
    /** Strikes the rock near the player. Returns whether a beetle heard it. */
    knock(x, z) { const at = locate(x, z), b = beetles.find((q) => q.state === 'low' && q.since > BEETLE.tired && Math.abs(at.s - q.s) < BEETLE.hear); if (!b) return false; b.state = 'up'; b.since = 0; return true; },
    /** Returns what happened: 'over', 'missed', 'dive', 'broke' (the hawk gave up), 'snatched', or null. */
    update(dt, p) {
      t += dt; const g = gustAt(t), at = locate(p.x, p.z); let event = null;
      for (const b of beetles) { b.since += dt; if (b.state === 'up') { if (g.power > 0.7 && b.since > BEETLE.rise) { b.state = 'over'; b.since = 0; event = 'over'; } else if (b.since > BEETLE.up) { b.state = 'low'; b.since = 0; event = 'missed'; } } else if (b.state === 'over' && b.since > BEETLE.over) { b.state = 'gone'; b.since = 0; } }
      // No hawk can stoop through a gust; in still air it watches whoever carries something and is not under a rock
      const seen = carrying && g.phase === 'calm' && !underEave(at) && at.s > 3;
      if (dive) { dive.k += dt / HAWK.dive; if (!seen) { dive = null; bare = 0; event = 'broke'; } else if (dive.k >= 1) { dive = null; bare = 0; carrying = false; event = 'snatched'; } }
      else { bare = seen ? bare + dt : Math.max(0, bare - 2 * dt); if (bare > HAWK.notice) { dive = { k: 0 }; event = 'dive'; } }
      return event;
    }
  };
}
