// 星盤幼鹿的骨架和動作。四條腿各三節，蹄子要落在哪裡先算好，再反推膝蓋。
// 尺寸以身高（到角尖）為一，面向 +z，左邊在 +x。
import { T } from './kit.js';
import { heave, slam, smooth } from './blade-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, min, max, abs, atan2, acos, hypot, exp, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
// 每條腿的關節（z、y）：肩或髖、膝、踝、蹄尖。模型定格在小跑的一步，四條腿都不一樣。
const legs = {
  FL: { x: 0.128, at: [[0.094, 0.446], [0.198, 0.27], [0.126, 0.142], [0.063, 0.09]] },
  FR: { x: -0.128, at: [[0.094, 0.446], [0.198, 0.27], [0.293, 0.106], [0.315, 0.02]] },
  BL: { x: 0.13, at: [[-0.13, 0.446], [-0.293, 0.28], [-0.248, 0.104], [-0.225, 0.02]] },
  BR: { x: -0.13, at: [[-0.13, 0.446], [-0.293, 0.28], [-0.327, 0.104], [-0.315, 0.02]] },
};
const HOME = { F: 0.13, B: -0.25 };
const plan = [
  { name: 'body', parent: null, at: [0, 0.45, -0.02], caps: [[[0, 0.45, 0.12], [0, 0.44, -0.17], 0.095], [[0, 0.36, 0.02], [0, 0.36, 0.08], 0.05]] },
  { name: 'neck', parent: 'body', at: [0, 0.54, 0.12], caps: [[[0, 0.575, 0.13], [0, 0.63, 0.155], 0.05]] },
  { name: 'head', parent: 'neck', at: [0, 0.665, 0.165], caps: [[[0, 0.72, 0.17], [0, 0.66, 0.25], 0.055], [[0, 0.75, 0.18], [0, 0.95, 0.14], 0.2]] },
  { name: 'tail', parent: 'body', at: [0, 0.53, -0.245], caps: [[[0, 0.525, -0.27], [0, 0.57, -0.33], 0.025]] },
  ...Object.entries(legs).flatMap(([k, { x, at: [a, b, c, d] }]) => {
    const v = ([z, y]) => [x, y, z],
      mid = k[0] === 'B' ? [x, 0.307, -0.175] : null;
    return [
      { name: 'up' + k, parent: 'body', at: v(a), caps: mid ? [[v(a), mid, 0.05], [mid, v(b), 0.032]] : [[v(a), v(b), 0.042]] },
      { name: 'lo' + k, parent: 'up' + k, at: v(b), caps: [[v(b), v(c), 0.028]] },
      { name: 'hf' + k, parent: 'lo' + k, at: v(c), caps: [[v(c), v(d), 0.034]] },
    ];
  }),
];
export const bindFawn = (source) => bind('fawn', source, { plan, soft: 0.004 });

// ---- 姿勢 ----
// y、z 是身體的升降和前後，pitch 抬頭為負。neck、head 是低頭多少。paws 是四蹄相對原位的 [前後, 離地]。
const F0 = [0, 0];
const still = { y: [0], z: [0], tilt: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], FL: F0, FR: F0, BL: F0, BR: F0, shake: [0], tail: [0] };
const low = { neck: [0.95, 0, 0], head: [0.45, 0, 0], y: [-0.03], tilt: [0.12, 0, 0] };
// 前半是蓄力，用零到一的進度。出手以後用秒數。
const clips = {
  gore: {
    wind: [[0, {}], [0.25, { ...low, FL: [0.02, 0.09] }], [0.42, { ...low, FL: [-0.1, 0] }], [0.58, { ...low, FL: [0.03, 0.09] }], [0.75, { ...low, FL: [-0.1, 0], z: [-0.03] }], [1, { ...low, y: [-0.07], z: [-0.09], tilt: [0.08, 0, 0], FL: [-0.02, 0], BL: [0.06, 0], BR: [0.02, 0] }]],
    go: [[0.07, { neck: [0.75, 0, 0], head: [-0.05, 0, 0], z: [0.12], tilt: [-0.06, 0, 0], FL: [0.16, 0.05], FR: [0.12, 0.02], BL: [-0.12, 0], BR: [-0.14, 0.02] }], [0.17, { neck: [0.25, 0, 0], head: [-0.4, 0, 0], z: [0.12], tilt: [-0.2, 0, 0], FL: [0.12, 0], FR: [0.1, 0], BL: [-0.08, 0], BR: [-0.1, 0] }], [0.8, {}]],
  },
  stomp: {
    wind: [[0, {}], [0.3, { ...low, y: [-0.06] }], [0.75, { tilt: [-0.62, 0, 0], y: [0.09], neck: [0.4, 0, 0], head: [0.35, 0, 0], FL: [0.05, 0.3], FR: [0.09, 0.26], BL: [0.05, 0], BR: [0.03, 0] }], [1, { tilt: [-0.7, 0, 0], y: [0.1], neck: [0.45, 0, 0], head: [0.4, 0, 0], FL: [0.06, 0.34], FR: [0.1, 0.32], BL: [0.05, 0], BR: [0.03, 0] }]],
    go: [[0.06, { tilt: [0.16, 0, 0], y: [-0.05], neck: [0.5, 0, 0], shake: [1], FL: [0.05, 0], FR: [0.05, 0] }], [0.35, { tilt: [0.1, 0, 0], y: [-0.03], neck: [0.3, 0, 0] }], [0.9, {}]],
  },
  rush: {
    wind: [[0, {}], [0.3, { ...low, shake: [0.6] }], [1, { ...low, neck: [1.15, 0, 0], y: [-0.08], z: [-0.08], shake: [1.5], FL: [-0.03, 0], BL: [0.05, 0], BR: [0.05, 0] }]],
    go: [[0.62, { neck: [0.9, 0, 0], head: [0.1, 0, 0], y: [0], run: [1] }], [0.85, { tilt: [-0.14, 0, 0], z: [-0.05], neck: [0.2, 0, 0], FL: [0.13, 0], FR: [0.1, 0], y: [-0.04] }], [1.7, {}]],
  },
};
const mix = (u, v, k) => u.map((x, i) => x + (v[i] - x) * k);
const full = (o) => ({ ...still, run: [0], ...o });
function pick(frames, t, ease) {
  let i = 0;
  while (i < frames.length - 1 && t > frames[i + 1][0]) i++;
  const [t0, a] = frames[i],
    [t1, b] = frames[min(i + 1, frames.length - 1)],
    u = full(a),
    v = full(b),
    k = t1 > t0 ? ease(clamp((t - t0) / (t1 - t0))) : 1,
    out = {};
  for (const key in u) out[key] = mix(u[key], v[key], k);
  return out;
}
// 在側面這個平面上：從 a 到 b 的角度，以前方為零、往下為正，正好是繞 x 軸轉的方向。
const slope = (a, b) => atan2(-(b[1] - a[1]), b[0] - a[0]);
function step(rig, key, goal, tilt, hoof) {
  const [a, b, c, d] = legs[key].at,
    front = key[0] === 'F',
    l1 = hypot(b[0] - a[0], b[1] - a[1]),
    l2 = hypot(c[0] - b[0], c[1] - b[1]),
    s = rig.joint.set(legs[key].x, a[1] - 0.45, a[0] + 0.02).applyQuaternion(rig.bone.body.quaternion).add(rig.bone.body.position),
    dz = goal[0] - s.z,
    dy = goal[1] - s.y,
    dist = clamp(hypot(dz, dy), abs(l1 - l2) + 0.01, l1 + l2 - 0.003),
    line = atan2(-dy, dz),
    bend = acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)),
    // 前膝朝前，後腿的飛節朝後。
    A = line + (front ? -bend : bend),
    knee = [s.z + l1 * cos(A), s.y - l1 * sin(A)],
    foot = [s.z + dist * cos(line), s.y - dist * sin(line)],
    B = slope(knee, foot),
    ra = A - slope(a, b) - tilt,
    rb = B - slope(b, c) - (A - slope(a, b));
  rig.bone['up' + key].rotation.x = ra;
  rig.bone['lo' + key].rotation.x = rb;
  rig.bone['hf' + key].rotation.x = hoof - slope(c, d) - (B - slope(b, c));
}
export function poseFawn(rig, { name, t, wind = 1, clip, pace = 0, phase = 0, age = 0, hold = 1 }) {
  const { bone, spin } = rig;
  rig.joint ??= new T.Vector3();
  let now;
  if (name === 'attack' && clips[clip]) {
    const c = clips[clip];
    now = t < wind ? pick(c.wind, t / wind, smooth) : pick([[0, c.wind.at(-1)[1]], ...c.go], t - wind, clip === 'stomp' ? heave : slam);
  } else {
    // 平時一格一格地轉頭，像鐘上的小人。
    const beat = Math.floor(age * 1.3) + smooth(((age * 1.3) % 1) * 5),
      ready = !['idle', 'pop', 'sat'].includes(name);
    now = full({ neck: [0.05 + 0.03 * sin(age * 1.4), (ready ? 0.05 : 0.3) * sin(beat * 1.9), 0], head: [0.03 * sin(age * 1.1), 0.15 * sin(beat * 2.7) * (ready ? 0.3 : 1), 0.1 * sin(beat * 1.3) * (ready ? 0 : 1)], y: [0.004 * sin(age * 1.4)], tail: [0.35 * sin(age * 5) * max(0, sin(age * 0.8))] });
    if (name === 'idle' && pace < 0.05) {
      // 偶爾低頭聞聞花。
      const graze = smooth(sin(age * 0.33 + (rig.quirk ?? 0)) * 3 - 1.6);
      now.neck[0] += 1.15 * graze;
      now.head[0] += 0.35 * graze;
    }
    if (name === 'call') {
      const k = smooth(t / 0.4);
      now.neck = mix(now.neck, [-0.35, 0, 0], k);
      now.head = mix(now.head, [-0.5 + 0.06 * sin(t * 40), 0, 0], k);
      now.FL = mix(now.FL, [0.02, 0.05 + 0.05 * sin(t * 14)], k);
      now.shake = [0.7 * k];
    }
    if (name === 'sat' || name === 'stagger') {
      const k = name === 'sat' ? smooth(t / 0.7) : slam(clamp(t / 0.14)) * (1 - smooth((t - hold + 0.35) / 0.35)),
        sway = sin(t * 11) * exp(-t * 1.7),
        down = name === 'sat' ? full({ y: [-0.21], tilt: [-0.05, 0, 0.05], neck: [0.75, 0.15, 0], head: [0.4, 0, 0.15], FL: [0.15, 0.03], FR: [0.13, 0.03], BL: [0.12, 0.02], BR: [0.14, 0.02] }) : full({ y: [-0.09], tilt: [0.14, 0.05 * sway, 0.12 * sway], neck: [0.7, 0.4 * sway, 0], head: [0.3, 0.3 * sway, 0.3 * sway], FL: [0.13, 0], FR: [-0.05, 0], BL: [0.05, 0], BR: [-0.08, 0], shake: [0.6 * exp(-t)] });
      for (const key in now) now[key] = mix(now[key], down[key], k);
    }
  }
  // 走路和奔跑：對角的兩條腿一起動，跑起來前腿、後腿各成一對。
  const go = clamp(pace / 1.6),
    gallop = max(now.run[0], clamp((pace - 4) / 2));
  if (go > 0 || gallop > 0) {
    const amp = 0.09 * go + 0.11 * gallop;
    for (const [key, off] of [['FL', 0], ['BR', gallop > 0.5 ? PI - 0.5 : 0], ['FR', gallop > 0.5 ? 0.6 : PI], ['BL', gallop > 0.5 ? PI : PI]]) {
      const a = phase * (gallop > 0.5 ? 1.5 : 1.25) + off,
        k = max(go, gallop);
      now[key] = [now[key][0] + amp * sin(a) * k, now[key][1] + (0.05 + 0.07 * gallop) * max(0, cos(a)) * k];
    }
    now.y = [now.y[0] + 0.012 * abs(sin(phase * 1.25)) * go + 0.035 * sin(phase * 1.5) * gallop];
    now.tilt = [now.tilt[0] + 0.09 * cos(phase * 1.5) * gallop, now.tilt[1], now.tilt[2]];
  }
  const mark = name === 'attack' ? clip : name;
  if (rig.mark !== mark) Object.assign(rig, { mark, from: rig.last ?? null, since: age });
  const k = rig.from ? smooth((age - rig.since) / 0.15) : 1;
  if (k < 1) for (const key in now) now[key] = mix(rig.from[key], now[key], k);
  else rig.from = null;
  rig.last = now;
  const jit = now.shake[0] * 0.004;
  bone.body.position.set(jit * sin(age * 77), 0.45 + now.y[0] + jit * sin(age * 91), -0.02 + now.z[0]);
  bone.body.rotation.set(...now.tilt);
  bone.neck.rotation.set(...now.neck, 'YXZ');
  bone.head.rotation.set(...now.head, 'YXZ');
  bone.tail.rotation.set(0.1 * sin(age * 2), now.tail[0], 0);
  for (const key in legs) {
    const [dz, lift] = now[key],
      h = key[0] === 'F' ? HOME.F : HOME.B;
    // 踝離地 0.104，蹄尖朝前下方。抬起來時蹄子往後收。
    step(rig, key, [h + dz, 0.104 + lift], now.tilt[0], 1.27 + min(1.1, lift * 7));
  }
  spin.rotation.y = 0;
}
export const fawnClips = Object.keys(clips);
