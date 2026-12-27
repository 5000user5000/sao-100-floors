// 白瓷獵犬的骨架和動作。四條腿都是腳爪先定位，再反推關節。後腿多一節跗骨，跑起來背脊一弓一張。
// 尺寸以耳尖的高度為一，面向 +z，左邊在 +x。
import { T } from './kit.js';
import { heave, slam, smooth } from './blade-rig.js';
import { clamp, keyed, mix, settle } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, max, abs, atan2, acos, hypot, exp, PI } = Math;
const SIZE = 0.5226,
  n = (v) => v / SIZE,
  at = (x, y, z) => [n(x), n(y), n(z)];
// 每條腿的關節（z、y）。前腿是肩、肘、腕、爪尖，後腿是髖、膝、飛節、踝、爪尖。
const front = [[0.135, 0.345], [0.105, 0.21], [0.25, 0.08], [0.31, 0.02]],
  back = [[-0.215, 0.38], [-0.25, 0.205], [-0.395, 0.215], [-0.46, 0.085], [-0.4, 0.015]];
const legs = {
  FL: { x: 0.155, at: front, on: 'body' },
  FR: { x: -0.155, at: front, on: 'body' },
  BL: { x: 0.12, at: back, on: 'rump' },
  BR: { x: -0.12, at: back, on: 'rump' },
};
const BODY = [0, 0.36, 0.1],
  RUMP = [0, 0.37, -0.06];
// 站定時腕和飛節落在哪裡（z、y）。
const HOME = { F: [0.15, 0.082], B: [-0.335, 0.205] };
const plan = [
  { name: 'body', parent: null, at: at(...BODY), caps: [[at(0, 0.36, 0.2), at(0, 0.36, 0), n(0.085)]] },
  { name: 'rump', parent: 'body', at: at(...RUMP), caps: [[at(0, 0.37, -0.1), at(0, 0.39, -0.24), n(0.07)]] },
  { name: 'neck', parent: 'body', at: at(0, 0.4, 0.23), caps: [[at(0, 0.41, 0.25), at(0, 0.43, 0.31), n(0.06)]] },
  { name: 'head', parent: 'neck', at: at(0, 0.425, 0.315), caps: [[at(0, 0.45, 0.35), at(0, 0.43, 0.46), n(0.04)], [at(0, 0.47, 0.33), at(0, 0.52, 0.31), n(0.04)]] },
  { name: 'jaw', parent: 'head', at: at(0, 0.39, 0.352), caps: [[at(0, 0.365, 0.37), at(0, 0.315, 0.445), n(0.016)]] },
  { name: 'tail', parent: 'rump', at: at(0, 0.425, -0.29), caps: [[at(0, 0.43, -0.31), at(0, 0.475, -0.43), n(0.018)]] },
  ...Object.entries(legs).flatMap(([k, { x, at: p, on }]) => {
    const v = ([z, y], out = 1) => at(x * out, y, z);
    return p[0] === front[0]
      ? [
          { name: 'up' + k, parent: on, at: v(p[0]), caps: [[v(p[0]), v(p[1]), n(0.036)]] },
          { name: 'lo' + k, parent: 'up' + k, at: v(p[1]), caps: [[v(p[1]), v(p[2]), n(0.026)]] },
          { name: 'pw' + k, parent: 'lo' + k, at: v(p[2]), caps: [[v([0.27, 0.055]), v([0.4, 0.02], 1.1), n(0.03)]] },
        ]
      : [
          { name: 'up' + k, parent: on, at: v(p[0]), caps: [[v(p[0]), v(p[1]), n(0.045)]] },
          { name: 'lo' + k, parent: 'up' + k, at: v(p[1]), caps: [[v(p[1]), v(p[2]), n(0.026)]] },
          { name: 'mt' + k, parent: 'lo' + k, at: v(p[2]), caps: [[v(p[2]), v(p[3]), n(0.022)]] },
          { name: 'pw' + k, parent: 'mt' + k, at: v(p[3]), caps: [[v([-0.45, 0.04]), v([-0.36, 0.015]), n(0.026)]] },
        ];
  }),
];
export const bindHound = (source) =>
  bind('hound', source, {
    plan,
    soft: 0.006,
    prep(geo) {
      geo.scale(1 / SIZE, 1 / SIZE, 1 / SIZE);
      return [];
    },
  });

// ---- 姿勢 ----
// y、z 是身體的升降和前後，tilt 抬頭為負，arch 是背脊往下弓。四爪是相對原位的 [前後, 離地]。以身高為單位。
const O = [0, 0];
const still = { y: [0], z: [0], tilt: [0, 0, 0], arch: [0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: [0], tail: [0, 0], FL: O, FR: O, BL: O, BR: O, shake: [0], run: [0] };
const crouch = { y: [-0.13], z: [-0.12], tilt: [0.16, 0, 0], arch: [-0.12, 0], neck: [0.1, 0, 0], head: [-0.2, 0, 0], jaw: [0.35], tail: [0.35, 0], FL: [0.12, 0], FR: [0.08, 0], BL: [0.08, 0], BR: [0.12, 0] };
const rearL = { y: [0.05], z: [0.02], tilt: [-0.42, 0.12, 0], arch: [0.3, 0], neck: [0.3, 0, 0], head: [0.1, 0, 0], jaw: [0.5], FL: [0.16, 0.62], FR: [0.06, 0.28], BL: [0.1, 0], BR: [0.04, 0] },
  rakeL = { y: [-0.05], z: [0.16], tilt: [0.08, -0.16, 0.08], arch: [0.05, 0], neck: [0.15, 0, 0], head: [-0.1, 0, 0], jaw: [0.62], FL: [0.36, 0.03], FR: [0.08, 0.3], BL: [-0.06, 0], BR: [0.02, 0] },
  rakeR = { ...rakeL, tilt: [0.08, 0.16, -0.08], FL: [0.08, 0.24], FR: [0.38, 0.03] };
const clips = {
  claws: {
    wind: [[0, {}], [0.55, crouch], [1, rearL]],
    go: [[0.06, rakeL, slam], [0.13, { ...rakeL, FR: [0.14, 0.52], tilt: [-0.12, 0, 0] }], [0.21, rakeR, slam], [0.3, { ...rakeR, neck: [-0.3, 0, 0], jaw: [0.75], tilt: [-0.2, 0, 0], z: [0.06] }], [0.42, { ...rakeR, z: [0.24], neck: [0.35, 0, 0], jaw: [0.02], FL: [0.2, 0] }, slam], [0.62, { ...crouch, z: [0.02], jaw: [0.1] }], [1.05, {}]],
  },
  pounce: {
    wind: [[0, {}], [0.35, crouch], [0.8, { ...crouch, y: [-0.2], z: [-0.22], shake: [1], jaw: [0.2] }], [1, { ...crouch, y: [-0.22], z: [-0.26], shake: [1.4], jaw: [0.1] }]],
    go: [[0.08, { y: [0.16], z: [0.1], tilt: [-0.22, 0, 0], arch: [-0.18, 0], neck: [-0.05, 0, 0], jaw: [0.75], FL: [0.42, 0.42], FR: [0.38, 0.4], BL: [-0.36, 0.1], BR: [-0.4, 0.08], tail: [-0.3, 0] }, slam], [0.17, { y: [0.1], z: [0.14], tilt: [0.06, 0, 0], arch: [0, 0], neck: [0.2, 0, 0], jaw: [0.05], FL: [0.42, 0.2], FR: [0.4, 0.22], BL: [-0.25, 0.3], BR: [-0.28, 0.28] }], [0.32, { y: [-0.1], tilt: [0.16, 0, 0], arch: [0.2, 0], neck: [0.1, 0.35, 0], jaw: [0.05], FL: [0.24, 0], FR: [0.2, 0], BL: [0.2, 0], BR: [0.16, 0] }, slam], [0.55, { y: [-0.08], neck: [0.1, -0.4, 0], jaw: [0.05] }], [1.3, {}]],
  },
};
const slope = (a, b) => atan2(-(b[1] - a[1]), b[0] - a[0]);
const joint = new T.Vector3();
function step(rig, key, goal, flex) {
  const { at: p, x, on } = legs[key],
    fore = key[0] === 'F',
    [a, b, c, d, e] = p.map(([z, y]) => [n(z), n(y)]),
    l1 = hypot(b[0] - a[0], b[1] - a[1]),
    l2 = hypot(c[0] - b[0], c[1] - b[1]);
  // 肩或髖現在在哪裡。後半身再跟著背脊轉一次。
  joint.set(n(x), a[1], a[0]);
  if (!fore) joint.sub(rig.hinge).applyQuaternion(rig.bone.rump.quaternion).add(rig.hinge);
  joint.sub(rig.core0).applyQuaternion(rig.bone.body.quaternion).add(rig.bone.body.position);
  const lean = rig.bone.body.rotation.x + (fore ? 0 : rig.bone.rump.rotation.x),
    dz = goal[0] - joint.z,
    dy = goal[1] - joint.y,
    dist = clamp(hypot(dz, dy), abs(l1 - l2) + 0.02, l1 + l2 - 0.006),
    line = atan2(-dy, dz),
    bend = acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)),
    // 前肘朝後，後膝朝前。
    A = line + (fore ? bend : -bend),
    knee = [joint.z + l1 * cos(A), joint.y - l1 * sin(A)],
    foot = [joint.z + dist * cos(line), joint.y - dist * sin(line)],
    B = slope(knee, foot),
    ta = A - slope(a, b),
    tb = B - slope(b, c);
  rig.bone['up' + key].rotation.x = ta - lean;
  rig.bone['lo' + key].rotation.x = tb - ta;
  // 腳掌平貼地面，抬起來的時候往後收。
  if (fore) rig.bone['pw' + key].rotation.x = flex * 1.1 - tb;
  else {
    // 坐下或趴下時整段跗骨貼著地。
    const flat = 1.75 * clamp((n(HOME.B[1]) - goal[1]) / 0.27);
    rig.bone['mt' + key].rotation.x = flex * 0.35 - 0.12 - flat - tb;
    rig.bone['pw' + key].rotation.x = 0.12 + flex * 0.75 + flat;
  }
}
const curl = { y: [-0.4], tilt: [0.03, 0, 0.03], arch: [0.05, 0.3], neck: [0.62, 0.35, 0], head: [-0.1, 0.35, 0.1], tail: [0.5, 0.9], FL: [0.22, -0.06], FR: [0.18, -0.06], BL: [0.34, -0.3], BR: [0.36, -0.3] };
export function poseHound(rig, { name, t, wind = 1, clip, pace = 0, phase = 0, age = 0, hold = 1 }) {
  const { bone, spin } = rig;
  rig.hinge ??= new T.Vector3(...at(...RUMP));
  rig.core0 ??= new T.Vector3(...at(...BODY));
  let now;
  if (name === 'attack' && clips[clip]) {
    const c = clips[clip];
    now = t < wind ? keyed(still, c.wind, t / wind) : keyed(still, [[0, c.wind.at(-1)[1]], ...c.go], t - wind);
  } else {
    // 平時東聞西聞，耳朵和頭一格一格地轉。
    const beat = Math.floor(age * 1.1) + smooth(((age * 1.1) % 1) * 4),
      alert = !['idle', 'pop', 'nap'].includes(name),
      sniff = alert || pace > 0.05 ? 0 : smooth(sin(age * 0.37 + (rig.quirk ?? 0)) * 3 - 1.5);
    now = keyed(still, [[0, {
      y: [0.006 * sin(age * 2.1) - (alert ? 0.03 : 0)],
      neck: [alert ? 0.12 : 0.75 * sniff - 0.08, (alert ? 0.03 : 0.26) * sin(beat * 1.9), 0],
      head: [alert ? -0.05 : 0.3 * sniff, (alert ? 0.03 : 0.2) * sin(beat * 2.7), (alert ? 0 : 0.14) * sin(beat * 1.3)],
      jaw: [alert ? 0.24 + 0.05 * sin(age * 7) : 0.04],
      tail: [alert ? 0.15 : 0.06 * sin(age * 1.7), 0.35 * sin(age * (alert ? 9 : 3.1))],
      tilt: [0.22 * sniff * 0.4, 0, 0],
    }]], 0);
    if (name === 'nap') now = keyed(still, [[0, { ...curl, y: [curl.y[0] + 0.012 * sin(age * 1.1)] }]], 0);
    if (name === 'call') {
      // 坐下來，仰頭報告。
      const k = smooth(t / 0.45) * (1 - smooth((t - hold + 0.5) / 0.5)),
        sit = { ...still, y: [-0.07], tilt: [-0.62, 0, 0], arch: [0.1, 0], neck: [0.1, 0, 0], head: [-0.25 + 0.03 * sin(t * 17), 0, 0], jaw: [0.18 + 0.16 * abs(sin(t * 11))], tail: [0.1, 0.5 * sin(age * 8)], FL: [-0.02, 0], FR: [-0.02, 0], BL: [0.42, -0.29], BR: [0.42, -0.29] };
      for (const key in now) now[key] = mix(now[key], sit[key], k);
    }
    if (name === 'stagger') {
      const k = slam(clamp(t / 0.12)) * (1 - smooth((t - hold + 0.35) / 0.35)),
        sway = sin(t * 12) * exp(-t * 1.8),
        down = { ...still, y: [-0.17], tilt: [0.18, 0.1 * sway, 0.14 + 0.1 * sway], neck: [0.45, 0.35 * sway, 0], head: [0.2, 0, 0.3 * sway], jaw: [0.4], tail: [0.6, 0], FL: [0.28, 0], FR: [0.05, 0], BL: [0.05, 0], BR: [0.18, 0], shake: [0.5] };
      for (const key in now) now[key] = mix(now[key], down[key], k);
    }
  }
  // 慢步時對角的腿一起動，快跑時前腿、後腿各成一對，背脊跟著收放。
  const go = clamp(pace / 1.4),
    gallop = clamp((pace - 3) / 1.6);
  if (go > 0) {
    const fast = gallop > 0.5,
      w = phase * (fast ? 1 : 1.35),
      amp = 0.17 + 0.2 * gallop;
    for (const [key, off] of [['FL', 0], ['BR', fast ? PI + 0.35 : 0], ['FR', fast ? 0.55 : PI], ['BL', PI]]) {
      const a = w + off;
      now[key] = [now[key][0] + amp * sin(a) * go, now[key][1] + (0.09 + 0.14 * gallop) * max(0, cos(a)) * go];
    }
    now.y = [now.y[0] + 0.02 * abs(sin(w)) * go + 0.06 * sin(w + 0.9) * gallop];
    now.tilt = [now.tilt[0] + 0.12 * cos(w + 0.4) * gallop, now.tilt[1], now.tilt[2]];
    now.arch = [now.arch[0] + 0.22 * sin(w + PI) * gallop, now.arch[1]];
    now.neck = [now.neck[0] - 0.1 * cos(w + 0.4) * gallop + 0.12 * gallop, now.neck[1], now.neck[2]];
  }
  settle(rig, now, name === 'attack' ? clip : name, age, name === 'nap' ? 0.5 : 0.14);
  const jit = now.shake[0] * 0.006;
  bone.body.position.set(rig.core0.x + jit * sin(age * 77), rig.core0.y + now.y[0] + jit * sin(age * 91), rig.core0.z + now.z[0]);
  bone.body.rotation.set(...now.tilt);
  bone.rump.rotation.set(now.arch[0], now.arch[1], 0);
  bone.neck.rotation.set(...now.neck, 'YXZ');
  bone.head.rotation.set(...now.head, 'YXZ');
  bone.jaw.rotation.x = now.jaw[0] - 0.55; // 模型定格在張著嘴的樣子。
  bone.tail.rotation.set(now.tail[0], now.tail[1], 0);
  for (const key in legs) {
    const [dz, lift] = now[key],
      h = HOME[key[0]];
    step(rig, key, [n(h[0]) + dz, n(h[1]) + lift], clamp(lift * 3.2, 0, 1.2));
  }
  spin.rotation.y = 0;
}
export const houndClips = Object.keys(clips);
