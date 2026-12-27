// How the wind-glider ferret stands and moves: where every joint is, as numbers. No drawing. The body's own units (ferret-body.js draws it SIZE
// times as large), seconds, radians; x to its left, y up, z ahead. Feet on the ground stay where they are while the long back bends above them;
// every change of pose runs through a spring, so that weight can be seen: it gathers, overshoots a little and settles.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const SIZE = 1.5;
/** Joints at rest, those of the left side; the right one mirrors them. */
export const REST = {
  hips: [0, 0.225, -0.3], loin: [0, 0.245, -0.17], mid: [0, 0.25, -0.03], chest: [0, 0.235, 0.12], neck: [0, 0.265, 0.25], nape: [0, 0.31, 0.34], head: [0, 0.355, 0.43], nose: [0, 0.34, 0.6],
  tail0: [0, 0.235, -0.4], tail1: [0, 0.232, -0.53], tail2: [0, 0.225, -0.67], tail3: [0, 0.215, -0.81], tail4: [0, 0.205, -0.94], tail5: [0, 0.2, -1.05],
  arm: [0.07, 0.2, 0.19], fore: [0.095, 0.115, 0.135], hand: [0.1, 0.035, 0.195], finger: [0.104, 0.02, 0.255], thigh: [0.07, 0.21, -0.31], shank: [0.108, 0.12, -0.235], foot: [0.108, 0.04, -0.325], toe: [0.112, 0.02, -0.25], ear: [0.052, 0.405, 0.43], eartip: [0.078, 0.452, 0.42]
};
export const SPINE = ['hips', 'loin', 'mid', 'chest', 'neck', 'nape', 'head', 'nose'], TAIL = ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const R = REST, LONG = SPINE.slice(1).map((n, i) => len(sub(R[n], R[SPINE[i]]))), PITCH = SPINE.slice(1).map((n, i) => { const d = sub(R[n], R[SPINE[i]]); return Math.atan2(d[1], d[2]); }), TLONG = TAIL.slice(1).map((n, i) => len(sub(R[n], R[TAIL[i]])));
const L = { arm: len(sub(R.fore, R.arm)), fore: len(sub(R.hand, R.fore)), thigh: len(sub(R.shank, R.thigh)), shank: len(sub(R.foot, R.shank)) };
/** Axes of a piece that points up by `pitch` and to the left by `yaw`, rolled about itself: ahead, up, to the left. */
export function axes(pitch, yaw = 0, roll = 0) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), c = Math.cos(roll), s = Math.sin(roll), d = [sy * cp, sp, cy * cp], u = [-sy * sp, cp, -cy * sp], l = [cy, 0, -sy];
  return { d, u: add([u[0] * c, u[1] * c, u[2] * c], l, s), l: add([l[0] * c, l[1] * c, l[2] * c], u, -s) };
}
const inside = (f, v) => [dot(f.l, v), dot(f.u, v), dot(f.d, v)], outside = (f, v) => [0, 1, 2].map((i) => f.l[i] * v[0] + f.u[i] * v[1] + f.d[i] * v[2]);
const fixed = (piece, joint) => inside(axes(PITCH[SPINE.indexOf(piece)]), sub(R[joint], R[piece])), ARM = fixed('chest', 'arm'), THIGH = fixed('hips', 'thigh'), EAR = fixed('head', 'ear'), ROOT = fixed('hips', 'tail0');
const flip = (v, q) => [v[0] * q, v[1], v[2]];

// phase: when each foot comes down (LEGS). duty: share of a stride on the ground. It walks low and slow, or bounds: both hind feet, both fore feet
export const LEGS = [['L', 1, false], ['R', -1, false], ['L', 1, true], ['R', -1, true]];
const WALK = { phase: [0, 0.5, 0.25, 0.75], duty: 0.62, stride: 0.42, lift: 0.045 }, BOUND = { phase: [0, 0.07, 0.5, 0.56], duty: 0.17, stride: 1.5, lift: 0.075 };
/** v: units of the body per second. */
export function gaitAt(v) { const run = ease((v - 1.3) / 1.7), m = (k) => mix(WALK[k], BOUND[k], run); return { run, duty: m('duty'), stride: m('stride') * (run > 0.5 ? clamp(0.75 + v * 0.055, 0.75, 1.1) : 1), lift: m('lift'), phase: WALK.phase.map((p, i) => mix(p, BOUND.phase[i], run)) }; }
/** One foot: how far ahead of its resting place, how high, how much it is rolled over its toes. It leaves and meets the ground at the ground's own pace. */
export function footAt(u, g, go = 1) {
  u -= Math.floor(u); const reach = g.stride * g.duty * go; if (u < g.duty) { const s = u / g.duty; return { z: reach * (0.5 - s), y: 0, roll: go * 0.75 * ease((s - 0.55) / 0.45), down: true }; }
  const v = (u - g.duty) / (1 - g.duty), m = -reach / g.duty * (1 - g.duty) * mix(0.9, 0.35, g.run), v2 = v * v, v3 = v2 * v;
  return { z: reach / 2 * (-(2 * v3 - 3 * v2 + 1) + 3 * v2 - 2 * v3) + m * (v3 - 2 * v2 + v + v3 - v2), y: g.lift * go * Math.sin(Math.PI * v) ** 1.5, roll: go * (0.75 * (1 - ease(v * 1.6)) + 0.8 * Math.sin(Math.PI * v) ** 2 * (1 - v)), down: false };
}
/** The middle joint between a and c, drawn towards `pole`; c is brought within reach. */
function bend(a, c, l1, l2, pole) {
  const line = sub(c, a), far = len(line), d = clamp(far, Math.abs(l1 - l2) + 0.004, (l1 + l2) * 0.998), n = unit(line), p = unit(add(pole, n, -dot(pole, n))), x = (l1 * l1 + d * d - l2 * l2) / (2 * d), end = add(a, n, d); return { mid: add(add(a, n, x), p, Math.sqrt(Math.max(0, l1 * l1 - x * x))), end, miss: Math.abs(far - d) };
}
const spring = (hz, damp, x = 0) => ({ x, v: 0, to(target, dt) { const w = TAU * hz; this.v += (w * w * (target - this.x) - 2 * damp * w * this.v) * dt; this.x += this.v * dt; return this.x; } });

export function createGait(seed = 0) {
  let u = seed * 0.37 % 1, life = seed * 5.3, shook = 9, spun = 9, was = '', pose = null;
  const S = { low: spring(3.2, 0.6), rear: spring(2.1, 0.62), wing: spring(4.2, 0.5), tailwing: spring(3, 0.52), flat: spring(4.5, 0.42), nose: spring(3, 0.7), turn: spring(2.6, 0.6), look: spring(2.4, 0.75), peer: spring(2.4, 0.75), sniff: spring(1.7, 0.85), press: spring(6, 0.5), bob: spring(3, 0.8, R.chest[1]), ears: spring(5, 0.6) };
  const tail = TLONG.map((_, i) => ({ p: spring(3.6 - 0.35 * i, 0.42), y: spring(2.5 - 0.22 * i, 0.38) }));
  /** want: { state, t (seconds in it), speed (m/s), turn (rad/s, to the left), climb (rise over run), look (rad to the left), hit }. */
  function tick(dt, { state = 'graze', t = 0, speed = 0, turn = 0, climb = 0, look = 0, hit = false }) {
    life += dt; if (state !== was) { if (state === 'rest') { shook = 0; spun = hit ? 0 : 9; } was = state; } shook += dt; spun += dt;
    const v = speed / SIZE, air = state === 'glide', still = state === 'rest', g = gaitAt(air || still ? 0 : v), go = air || still ? 0 : ease(v / 0.45), run = g.run * go; u += air || still ? 0 : v * dt / g.stride; u -= Math.floor(u); const w = u * TAU;
    // What it is about: nosing in the grass, sitting up to look, creeping, gathering itself, gliding, lying where it came down
    const mood = Math.sin(life * 0.53 + seed * 2) + Math.sin(life * 0.31 + seed), idle = state === 'graze' ? 1 - run : 0, up = state === 'alert' ? ease(t / 0.12) : idle * (1 - go) * ease((mood - 1) / 0.3), down = still && t < 0.62;
    const rear = S.rear.to(up, dt), low = S.low.to(state === 'crouch' ? 1 : state === 'stalk' ? 0.35 : 0, dt), press = S.press.to(state === 'crouch' && t > 0.72 ? 1 : 0, dt), wing = S.wing.to(air ? 1 : down ? 0.85 : 0, dt), hind = S.tailwing.to(air ? (t > 0.07 ? 1 : 0.15) : down ? 0.85 : 0, dt), flat = S.flat.to(down ? 1 : 0, dt), nose = S.nose.to(air ? clamp(climb * 1.7, -0.5, 0.5) : 0, dt), turning = S.turn.to(clamp(turn * 0.13, -0.6, 0.6), dt), eye = S.look.to(clamp(look, -1.1, 1.1) * (1 - 0.4 * run), dt), sniff = S.sniff.to(idle * (1 - up) * ease((-mood - 0.1) / 0.5), dt), ears = S.ears.to(air || state === 'crouch' ? 1 : run * 0.6, dt), fly = clamp(wing) * (1 - clamp(flat));
    const shake = shook > 1.05 && shook < 1.95 ? Math.sin((shook - 1.05) / 0.9 * Math.PI) : 0, wiggle = low > 0.5 && state === 'crouch' ? Math.sin(t * 21) * ease(t / 0.35) * (1 - press) : 0, breath = Math.sin(life * (still ? 9 : 3.4)) * (1 - run) * (still ? 1.6 : 1);
    // The back: arched even at rest, folded when the hind feet come forward, stretched when the fore feet reach out
    const fold = Math.cos(w) * run, arch = (0.14 + 0.2 * run + 0.42 * fold + 0.16 * low + 0.35 * press) * (1 - 0.9 * fly) * (1 - 0.8 * flat) * (1 - 0.35 * rear), stand = 1 - clamp(wing);
    const step = Math.sin(w) * go * (1 - g.run), hipY = 0.225 + 0.006 * step * step + run * (0.012 - 0.034 * Math.cos(w - 0.12 * TAU)) - 0.055 * low - 0.02 * press - 0.045 * rear - 0.12 * flat, chestY = 0.235 + run * (0.004 - 0.036 * Math.cos(w - 0.62 * TAU)) - 0.095 * low - 0.012 * press - 0.135 * flat - 0.035 * sniff + 0.0025 * breath;
    const hips = [0.018 * wiggle + 0.012 * step, hipY, -0.3 + 0.055 * fold - 0.03 * low - 0.035 * press + 0.02 * rear], bow = [arch, arch * 0.45, -arch * 0.5, -arch * 0.55], span = LONG[0] + LONG[1] + LONG[2];
    let rise = 0; for (let i = 0; i < 3; i++) rise += LONG[i] * Math.sin(PITCH[i] + bow[i]); let base = Math.asin(clamp((chestY - hipY - rise) / span, -0.9, 0.9)); base = mix(base, 0.86, rear); base = mix(base, nose, fly);
    const wave = 0.13 * Math.sin(w + 0.5) * go * (1 - g.run), yaws = [-0.5 * turning - wave + 0.1 * wiggle, -0.2 * turning - 0.4 * wave, 0.2 * turning + 0.4 * wave, 0.5 * turning + wave, 0.75 * turning + 0.3 * eye + 0.4 * wave, 0.9 * turning + 0.65 * eye, turning + eye];
    const joints = { hips }, frames = {}; let at = hips; const roll = (i) => -0.35 * turning * run + 0.07 * Math.sin(life * 2.3 + seed) * fly + 0.38 * shake * Math.sin(shook * 46 - i * 0.8), level = S.bob.to(chestY, dt) - chestY;
    const pitches = [base + bow[0], base + bow[1], base + bow[2], base * (1 - 0.35 * rear) + bow[3] + 0.12 * low, 0, 0, 0].map((p, i) => p + PITCH[i]);
    pitches[4] = PITCH[4] + 0.5 * base * (1 - rear) + 0.45 * rear - 0.45 * run - 0.62 * low - 0.35 * fly - 0.25 * flat - 0.72 * sniff + clamp(level * 6, -0.3, 0.3); pitches[5] = PITCH[5] + 0.25 * base * (1 - rear) + 0.1 * rear - 0.4 * run - 0.45 * low - 0.35 * fly - 0.2 * flat - 0.78 * sniff + clamp(level * 6, -0.3, 0.3);
    pitches[6] = PITCH[6] + 0.05 * rear + 0.12 * low + 0.1 * fly + 0.15 * flat - (0.42 + 0.08 * Math.sin(life * 13)) * sniff - 0.08 * run + 0.02 * breath + 0.12 * nose;
    SPINE.slice(0, 7).forEach((n, i) => { const f = frames[n] = axes(pitches[i], yaws[i], roll(i)); joints[n] = at; at = add(at, f.d, LONG[i]); }); joints.nose = at;
    // The tail follows after: each piece runs behind the one before, and lags when the body turns or drops
    let root = add(hips, outside(frames.hips, ROOT)), py = yaws[0] + Math.PI, pp = -(pitches[0] - PITCH[0]) * 0.45 - 0.05 - 0.35 * rear + 0.12 * low * (1 - fly) + 0.05 * fly; joints.tail0 = root;
    tail.forEach((s, i) => {
      s.y.x -= turn * dt * 0.75; s.p.v -= S.nose.v * 0.25; const tip = i / 4; s.p.to(pp * (1 - 0.12 * i) + (i ? 0.06 * run * Math.sin(w - i) + 0.05 : 0) + 0.12 * low * tip, dt); s.y.to(py - Math.PI + 0.1 * Math.sin(life * 1.7 - i * 0.6) * (1 - run) * (1 - fly) + 0.5 * tip * tip * Math.sin(life * 12) * low * (state === 'crouch' ? 1 : 0.2) + 0.3 * shake * Math.sin(shook * 46 - 5 - i) - wave * 0.8 * Math.cos(i), dt); s.y.x = clamp(s.y.x, py - Math.PI - 0.75, py - Math.PI + 0.75);
      let p = clamp(s.p.x, pp - 0.7, pp + 0.7); const room = joints[TAIL[i]][1] - (0.068 - 0.005 * i) + Math.sin(p) * TLONG[i]; if (room < 0) p = Math.asin(clamp((0.068 - 0.005 * i - joints[TAIL[i]][1]) / TLONG[i], -1, 1)); s.p.x = p;
      const c = Math.cos(p), d = [-Math.sin(s.y.x) * c, Math.sin(p), -Math.cos(s.y.x) * c]; frames[TAIL[i]] = { d, u: [0, 1, 0] }; joints[TAIL[i + 1]] = add(joints[TAIL[i]], d, TLONG[i]); py = s.y.x + Math.PI; pp = p;
    });
    // Legs
    const bones = {}, stretch = (k) => 1 + 0.8 * clamp(k), feet = LEGS.map(([side, q, front], i) => {
      const f = footAt(u - g.phase[i], g, go), body = frames[front ? 'chest' : 'hips'], spread = clamp(front ? wing : hind, 0, 1.12), [upper, lower, paw, end] = front ? ['arm', 'fore', 'hand', 'finger'] : ['thigh', 'shank', 'foot', 'toe'], home = R[end], sole = sub(R[end], R[paw]);
      let top = add(joints[front ? 'chest' : 'hips'], outside(body, flip(front ? ARM : THIGH, q))); if (front) top = add(top, body.d, clamp(f.z * 0.35, -0.045, 0.045) * (1 - spread)); // the shoulder blade glides along
      const ball = [q * (home[0] * (1 - 0.3 * run) + 0.03 * low + (front ? 0 : 0.012 * rear)) - (front ? 0.02 * turning * go : 0), home[1] + f.y, home[2] + f.z + (front ? 0.03 * low + 0.02 * run : 0.02 * run + 0.035 * rear)], c = Math.cos(f.roll), s = Math.sin(f.roll), toe = [q * sole[0], sole[1] * c - sole[2] * s, sole[2] * c + sole[1] * s];
      let wrist = sub(ball, toe), dir = unit(toe), pole = front ? [q * (0.25 + 0.9 * low), 0.1, -1] : [q * (0.35 + 0.4 * low + 0.3 * rear), 0.25, 1], hold = 0;
      if (front && rear > 0.001) { hold = clamp(rear); const beg = 0.012 * Math.sin(life * 5 + q), out = add(top, outside(body, [q * 0.0, -0.105 + beg, -0.045])); wrist = blend(wrist, out, hold); dir = unit(blend(dir, [0, -0.85, 0.5], hold)); pole = blend(pole, outside(body, [q * 0.4, -0.2, -1]), hold); }
      if (spread > 0.001 || spread < 0) { const l = L[upper] + L[lower], ripple = 0.015 * Math.sin(life * 7 + i * 1.7), out = add(top, outside(body, front ? [q * l * 1.62, 0.02 + ripple, 0.115] : [q * l * 1.42, 0.012 - ripple, -0.13])); if (flat > 0) out[1] = mix(out[1], 0.045, clamp(flat)); const k = clamp(spread * 1.05); wrist = blend(wrist, out, k); dir = unit(blend(dir, outside(body, front ? [q * 0.9, 0.02, 0.42] : [q * 0.8, 0, -0.6]), k)); pole = blend(pole, front ? [q * 0.1, 0.35, -1] : [q * 0.1, 0.35, 1], k); }
      wrist[1] = Math.max(wrist[1], 0.03 - Math.min(0, dir[1]) * 0.055); const st = stretch(spread), leg = bend(top, wrist, L[upper] * st, L[lower] * st, pole);
      for (const [n, a, b, r, k] of [[upper, top, leg.mid, pole, st], [lower, leg.mid, leg.end, pole, st], [paw, leg.end, add(leg.end, dir), [0, 1, 0], 1]]) bones[n + side] = { p: a, d: unit(sub(b, a)), r, k };
      return { side, front, down: f.down && hold < 0.05 && spread < 0.05 && stand > 0.95, z: ball[2], y: ball[1], miss: leg.miss, wrist: leg.end };
    });
    for (const n of SPINE.slice(0, 7)) bones[n] = { p: joints[n], d: frames[n].d, r: frames[n].u, k: 1 }; for (const n of TAIL.slice(0, 5)) bones[n] = { p: joints[n], d: frames[n].d, r: frames[n].u, k: 1 };
    for (const [side, q] of [['L', 1], ['R', -1]]) bones['ear' + side] = { p: add(joints.head, outside(frames.head, flip(EAR, q))), d: unit(outside(frames.head, [q * (0.5 + 0.35 * ears), 0.9 - 0.45 * ears, -0.2 - 0.85 * ears + 0.12 * Math.max(0, Math.sin(life * 0.9 + q * 1.3)) ** 12])), r: frames.head.d, k: 1 };
    return { bones, joints, feet, wing: Math.max(clamp(wing), 0.36 * clamp(low) * (state === 'crouch' ? ease(t / 0.3) : 0)), fly, run, u, spin: spun < 0.62 ? TAU * (1 - (1 - spun / 0.62) ** 2) : 0 };
  }
  return { get u() { return u; }, /** Runs in small steps, that the springs stay calm when a page is slow. */ step(dt, want) { const n = Math.max(1, Math.ceil(dt * 90)); for (let i = 0; i < n; i++) pose = tick(dt / n, { ...want, t: Math.max(0, (want.t ?? 0) - dt * (n - 1 - i) / n) }); return pose; } };
}
