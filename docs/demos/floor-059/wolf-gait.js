// How the gale-worn ironwolf stands and moves: joints, gaits and poses as numbers. No drawing. Metres, seconds, radians; y up, z ahead.
// The trunk and the legs bend only in the upright plane, so that a foot on the ground stays exactly where it is while the body passes.
const J = (y, z) => ({ y, z });
/** Joints of the wolf at rest: height and distance ahead. */
export const REST = {
  hips: J(1.0, -0.5), spine: J(1.03, -0.16), chest: J(1.02, 0.2), neck: J(1.13, 0.48), head: J(1.34, 0.76), jaw: J(1.3, 0.82),
  scap: J(1.12, 0.3), arm: J(0.86, 0.45), fore: J(0.62, 0.28), meta: J(0.27, 0.31), paw: J(0.07, 0.34),
  thigh: J(0.94, -0.52), shank: J(0.62, -0.36), hock: J(0.34, -0.7), toe: J(0.07, -0.62)
};
export const LEGS = [['hindL', 'L', false], ['hindR', 'R', false], ['foreL', 'L', true], ['foreR', 'R', true]];
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const len = (a, b) => Math.hypot(b.y - a.y, b.z - a.z), dir = (a, b) => Math.atan2(b.z - a.z, b.y - a.y); // an angle from straight up towards ahead
const turned = (o, a, b, th) => { const y = b.y - a.y, z = b.z - a.z, c = Math.cos(th), s = Math.sin(th); return J(o.y + y * c - z * s, o.z + y * s + z * c); };
const R = REST;

// phase: when each foot comes down (order of LEGS). duty: share of a stride on the ground. stride: metres. lift: of the feet.
const WALK = { phase: [0, 0.5, 0.25, 0.75], duty: 0.6, stride: 1.22, lift: 0.1 }, TROT = { phase: [0, 0.5, 0.5, 1], duty: 0.38, stride: 2.1, lift: 0.15 }, RUN = { phase: [0, 0.14, 0.52, 0.68], duty: 0.22, stride: 4.1, lift: 0.24 };
const between = (a, b, k) => ({ phase: a.phase.map((p, i) => mix(p, b.phase[i], k)), duty: mix(a.duty, b.duty, k), stride: mix(a.stride, b.stride, k), lift: mix(a.lift, b.lift, k) });
export function gaitAt(speed) { const run = ease((speed - 4.4) / 2.6); return { ...(run > 0 ? between(TROT, RUN, run) : between(WALK, TROT, ease((speed - 1.1) / 1.2))), run }; }

/** One foot: z from its resting place, height, and how far it is rolled over its toes. u: 0–1 through the stride. */
export function footAt(u, gait, go = 1) {
  u -= Math.floor(u); const reach = gait.stride * gait.duty * go;
  if (u < gait.duty) { const s = u / gait.duty; return { z: reach * (0.5 - s), y: 0, roll: go * (0.5 * ease((s - 0.5) / 0.5) - 0.32 * (1 - ease(s / 0.4))), toes: go * 0.175 * ease((s - 0.5) / 0.5), down: true }; }
  const v = (u - gait.duty) / (1 - gait.duty); return { z: reach * (ease(v) - 0.5), y: gait.lift * go * Math.sin(Math.PI * v), roll: go * (0.5 - 0.82 * ease(v) + (0.55 + 0.5 * gait.run) * Math.sin(Math.PI * v)), toes: go * (0.175 * (1 - ease(v)) + (0.7 + 0.6 * gait.run) * Math.sin(Math.PI * v)), down: false };
}

/** Angles of two bones a → b → c, so that c comes to `to`. bend: 1 the middle joint goes back, −1 ahead. */
function reach(from, to, a, b, c, bend) {
  const l1 = len(a, b), l2 = len(b, c), d = clamp(len(from, to), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.002), line = dir(from, to), first = line + bend * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const mid = J(from.y + Math.cos(first) * l1, from.z + Math.sin(first) * l1), end = J(from.y + Math.cos(line) * d, from.z + Math.sin(line) * d); const round = (x) => Math.atan2(Math.sin(x), Math.cos(x)); return { first: round(first - dir(a, b)), second: round(dir(mid, end) - dir(b, c)), end };
}

export function createGait(seed = 0) {
  const now = { speed: 0, snarl: 0, low: 0, leap: 0 }; let u = seed * 0.37, life = seed * 2.1;
  return {
    get u() { return u; },
    /** want: { speed, snarl, low (crouched), leap }. Returns turns in the model's space (`at`), the hips' place, and the feet. */
    step(dt, want) {
      life += dt; now.speed = want.speed; for (const k of ['snarl', 'low', 'leap']) now[k] += ((want[k] ?? 0) - now[k]) * Math.min(1, dt * (k === 'leap' ? 12 : 5));
      const v = now.speed, g = gaitAt(v), go = ease(v / 0.7), trot = (1 - g.run) * go; u += v * dt / g.stride; u -= Math.floor(u);
      const w = u * TAU, leap = now.leap, breath = Math.sin(life * (1.7 + now.snarl * 2)) * (1 - go * 0.7);
      // The trunk: a gallop folds and stretches the back, a trot only bobs
      const fold = Math.cos(w - 0.6) * g.run, pitch = -0.06 * Math.sin(w - 0.4) * g.run - 0.62 * leap + 0.02 * now.low;
      const hips = J(R.hips.y - 0.03 - 0.1 * now.low - 0.05 * g.run - 0.12 * leap + 0.012 * trot * Math.cos(w * 2) + 0.05 * g.run * Math.sin(w + 0.6), R.hips.z + 0.25 * leap);
      const at = { hips: pitch + 0.2 * fold }; at.spine = pitch + 0.02 * fold; at.chest = pitch - 0.16 * fold + 0.05 * now.low - 0.01 * breath;
      const spine = turned(hips, R.hips, R.spine, at.hips), chest = turned(spine, R.spine, R.chest, at.spine);
      const down = 0.42 * now.low + 0.32 * now.snarl + 0.3 * g.run + 0.12 * trot; at.neck = at.chest * 0.4 + down + 0.02 * breath + 0.05 * trot * Math.sin(w * 2 + 1) - 0.1 * fold - 0.2 * leap; at.head = 0.3 * at.neck - 0.12 * now.snarl + 0.05 * leap; at.jaw = at.head - 0.07 * (1 - now.snarl) + 0.3 * now.snarl + 0.16 * g.run + 0.5 * leap + 0.03 * breath * (1 - go);
      const feet = LEGS.map(([name, side, fore], i) => {
        const f = footAt(u - g.phase[i], g, go), home = fore ? R.paw : R.toe; let y = home.y + f.y * (fore ? 1 : 0.6) + (f.down ? 0.012 * Math.max(0, f.roll) : 0), z = home.z + f.z - (fore ? 0 : 0.04 * go), roll = f.roll * (fore || f.down ? 1 : 0.8);
        if (fore && leap > 0.01) { const up = turned(chest, R.chest, J(0.72 - (side === 'L' ? 0 : 0.1), 0.98), at.chest); y = mix(y, up.y, leap * leap); z = mix(z, up.z, 1 - (1 - leap) ** 2); roll = mix(roll, -0.9, leap); } else if (!fore) z += 0.05 * leap;
        const ankle = J(y, z), knee = fore ? turned(ankle, R.paw, R.meta, roll) : turned(ankle, R.toe, R.hock, roll * 0.75);
        let top; if (fore) { at[`scap${side}`] = at.chest + clamp(-0.6 * (z - home.z), -0.36, 0.36) * (1 - leap); top = turned(turned(chest, R.chest, R.scap, at.chest), R.scap, R.arm, at[`scap${side}`]); } else top = turned(hips, R.hips, R.thigh, at.hips);
        const s = fore ? reach(top, knee, R.arm, R.fore, R.meta, 1) : reach(top, knee, R.thigh, R.shank, R.hock, -1);
        const [a, b, c, d] = fore ? ['arm', 'fore', 'meta', 'paw'] : ['thigh', 'shank', 'hock', 'toe']; at[a + side] = s.first; at[b + side] = s.second; at[c + side] = fore ? roll : roll * 0.75; at[d + side] = fore ? mix(f.toes, 0.5, leap) : f.toes;
        return { name, side, fore, y, z, down: f.down && !(fore && leap > 0.1), miss: Math.hypot(s.end.y - knee.y, s.end.z - knee.z) };
      });
      const wave = Math.sin(life * 1.3) * 0.12 * (1 - go) + Math.sin(w) * 0.1 * go;
      return { at, hips, feet, sway: wave, tail: 0.25 * now.low + 0.15 * now.snarl - 0.75 * g.run - 0.3 * trot - 0.4 * leap, look: Math.sin(life * 0.43) * Math.sin(life * 0.17 + 1) * 0.5 * (1 - now.snarl) * (1 - g.run) * (1 - leap), ears: Math.max(now.snarl, g.run * 0.8, leap), snarl: Math.max(now.snarl, leap) };
    }
  };
}
