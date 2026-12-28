// 庚鈞的骨架和動作：四條腿、三節脖子、八節尾巴，一對像鐵扇的翅膀。
// 尺寸以身高為一，面向 +z，左邊在 +x。腳爪落在哪裡先算好，再反推膝蓋。翅膀的骨指分外側和內側，中間的翼膜由兩根一起帶。
import { T } from './kit.js';
import { heave, slam, smooth } from './blade-rig.js';
import { along, clamp, keyed, mix, settle, string } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, min, max, abs, atan2, acos, hypot, PI } = Math;
const F = (n) => n / 60,
  SIZE = 0.696,
  MID = 0.12,
  at = (x, y, z) => [x / SIZE, y / SIZE, (z - MID) / SIZE];
// 每條腿的關節（z、y）：肩或髖、肘或膝、腕或踝、爪尖。
const legs = Object.fromEntries(
  [['F', 0.118, [[0.235, 0.31], [0.2, 0.198], [0.243, 0.07], [0.33, 0.02]]], ['B', 0.092, [[0.02, 0.245], [0.032, 0.135], [-0.032, 0.058], [0.04, 0.018]]]].flatMap(([k, x, j]) => ['L', 'R'].map((s) => [k + s, { x: ((s === 'L' ? 1 : -1) * x) / SIZE, at: j.map(([z, y]) => [(z - MID) / SIZE, y / SIZE]) }])),
);
const NECK = [at(0, 0.36, 0.25), at(0, 0.45, 0.258), at(0, 0.545, 0.29), at(0, 0.535, 0.43)],
  TAIL = [[0, 0.25, -0.02], [0, 0.125, -0.14], [0.03, 0.055, -0.182], [0.15, 0.06, -0.192], [0.27, 0.075, -0.212], [0.325, 0.082, -0.29], [0.3, 0.09, -0.375], [0.22, 0.1, -0.418], [0.095, 0.05, -0.405]].map((p) => at(...p)),
  ROOT = at(0.15, 0.395, 0.06),
  WRIST = at(0.215, 0.61, 0.09),
  OUTER = at(0.495, 0.48, -0.27),
  INNER = at(0.22, 0.29, -0.13);
const BODY = [0, 0.29 / SIZE, 0.02 / SIZE];
const v3 = (key, [z, y]) => [legs[key].x, y, z];
const neck = ['neck0', 'neck1', 'head'],
  tail = TAIL.slice(0, -1).map((_, i) => 'tail' + i);
const flip = ([x, y, z]) => [-x, y, z];
const plan = [
  { name: 'body', parent: null, at: BODY, caps: [[at(0, 0.31, 0.2), at(0, 0.27, 0.04), 0.12], [at(0.07, 0.4, 0.17), at(0.07, 0.36, 0.08), 0.08], [at(-0.07, 0.4, 0.17), at(-0.07, 0.36, 0.08), 0.08]] },
  { name: 'neck0', parent: 'body', at: NECK[0], caps: [[NECK[0], NECK[1], 0.06]] },
  { name: 'neck1', parent: 'neck0', at: NECK[1], caps: [[NECK[1], NECK[2], 0.05]] },
  { name: 'head', parent: 'neck1', at: NECK[2], caps: [[at(0, 0.58, 0.32), at(0, 0.53, 0.42), 0.06], [at(0.04, 0.62, 0.28), at(0.05, 0.69, 0.23), 0.03], [at(-0.04, 0.62, 0.28), at(-0.05, 0.69, 0.23), 0.03]] },
  ...tail.map((name, i) => ({ name, parent: i ? 'tail' + (i - 1) : 'body', at: TAIL[i], caps: [[TAIL[i], TAIL[i + 1], i ? 0.05 : 0.07]] })),
  ...Object.keys(legs).flatMap((k) => {
    const [a, b, c, d] = legs[k].at;
    return [
      { name: 'up' + k, parent: 'body', at: v3(k, a), caps: [[v3(k, a), v3(k, b), k[0] === 'F' ? 0.062 : 0.07]] },
      { name: 'lo' + k, parent: 'up' + k, at: v3(k, b), caps: [[v3(k, b), v3(k, c), 0.045]] },
      { name: 'paw' + k, parent: 'lo' + k, at: v3(k, c), caps: [[v3(k, c), v3(k, d), 0.06]] },
    ];
  }),
  ...['L', 'R'].flatMap((s) => {
    const p = s === 'L' ? (v) => v : flip;
    return [
      { name: 'wing' + s, parent: 'body', at: p(ROOT), caps: [] },
      { name: 'outer' + s, parent: 'wing' + s, at: p(WRIST), caps: [] },
      { name: 'inner' + s, parent: 'wing' + s, at: p(WRIST), caps: [] },
    ];
  }),
];
const sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = (a) => a.map((v) => v / hypot(...a));
const OUT = unit(sub(OUTER, WRIST)),
  IN = unit(sub(INNER, WRIST)),
  ARM = sub(WRIST, ROOT),
  MIDDLE = unit(OUT.map((v, i) => v + IN[i]));
// 翼膜依照夾角，由外側和內側的骨指分擔。貼著上臂的部分跟上臂走。
function membrane(p, s) {
  const w = sub(p, WRIST),
    reach = hypot(...w),
    d = unit(w),
    a = acos(clamp(dot(d, OUT), -1, 1)),
    b = acos(clamp(dot(d, IN), -1, 1)),
    share = clamp(b / (a + b || 1)),
    k = clamp(dot(sub(p, ROOT), ARM) / dot(ARM, ARM)),
    near = hypot(...sub(p, ROOT.map((v, i) => v + ARM[i] * k))),
    // 關節上往外翹的骨刺跟著上臂，不跟著骨指張開。
    own = dot(d, MIDDLE) < 0.25 ? 1 : max(1 - smooth((near - 0.05 - 0.06 * (1 - k)) / 0.05), 1 - smooth(reach / 0.05), smooth((p[2] - ROOT[2] - ARM[2] * k) / 0.03)),
    // 貼著腰的膜長在身體上，張開翅膀時只被拉平。
    body = smooth((0.33 - p[0]) / 0.1) * smooth((0.6 - p[1]) / 0.12);
  return [['body', body], ['wing' + s, (1 - body) * own], ['outer' + s, (1 - body) * (1 - own) * share], ['inner' + s, (1 - body) * (1 - own) * (1 - share)]];
}
export const bindGengjun = (source) =>
  bind('gengjun', source, {
    plan,
    soft: (a, b) => (/tail|neck/.test(a) && /tail|neck/.test(b) ? 0.03 : 0.016),
    prep(geo) {
      const p = geo.attributes.position,
        own = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          a = abs(x),
          s = x > 0 ? 'L' : 'R',
          q = at(x, y, z);
        p.setXYZ(i, ...q);
        // 翅膀：肩膀後上方、離開身體的部分。
        const wing = (a > 0.145 && y > 0.262 && z < 0.13 && !(a < 0.192 && y < 0.372 && z > -0.085)) || (a > 0.135 && y > 0.43 && z < 0.17) || (a > 0.1 && y > 0.5);
        own.push(wing ? membrane([abs(q[0]), q[1], q[2]], s) : null);
      }
      return own;
    },
  });

// ---- 姿勢 ----
// y、z 是身體的升降和前後，tilt 是俯仰（低頭為正）、轉身、側傾。neck 是三節的俯仰加上左右轉。
// FL 等是四爪相對原位的 [前後, 離地]。W 是左翼的 [上臂、外側骨指、內側骨指] 三個方向，V 不寫就和 W 對稱。
const FOLD = [0.12, 1, -0.3, 0.3, -0.62, -0.72, 0.06, -0.86, -0.5],
  RESTW = [...ARM, ...OUT, ...IN],
  WIDE = [0.8, 0.62, -0.12, 0.95, 0.22, -0.2, 0.42, -0.8, -0.42],
  HIGH = [0.5, 0.86, -0.1, 0.66, 0.72, -0.22, 0.62, -0.55, -0.56],
  DOWN = [0.95, -0.12, 0.05, 0.82, -0.56, -0.1, 0.25, -0.92, -0.3],
  SHIELD = [0.3, 0.5, 0.82, -0.46, -0.86, 0.22, -0.02, -0.98, 0.14],
  BURST = [0.86, 0.42, 0.2, 0.96, 0.2, 0.2, 0.6, -0.74, 0.12],
  BACK = [0.62, 0.62, -0.5, 0.6, 0.3, -0.75, 0.3, -0.7, -0.65],
  GUST = [0.62, 0.36, 0.7, 0.42, 0, 0.9, 0.36, -0.75, 0.55];
const dirs = along(TAIL),
  seg = (list) => tail.flatMap((_, i) => { const k = (i / 7) * (list.length - 1), n = min(list.length - 2, Math.floor(k)); return mix(list[n], list[n + 1], k - n); });
const CURL = dirs.map((v, i) => v / hypot(...dirs.slice(i - (i % 3), i - (i % 3) + 3))),
  SLEEP = CURL.map((v, i) => (i % 3 === 1 ? v * (i < 6 ? 0.3 : 0.6) : v)),
  TRAIL = seg([[0, -0.55, -0.84], [0.1, -0.16, -1], [0.45, 0.02, -0.9], [-0.1, 0.06, -1], [-0.5, 0.12, -0.86]]),
  LASH = seg([[0, -0.3, -0.95], [0, 0.12, -1], [-0.4, 0.35, -0.85], [-0.3, 0.5, -0.8], [0.5, 0.6, -0.6]]),
  STIFF = seg([[0, -0.2, -1], [0, 0.1, -1], [0, 0.15, -1], [0, 0.1, -1], [0, 0, -1]]);
const P0 = [0, 0];
const base = { y: [0], z: [0], tilt: [0, 0, 0], neck: [0, 0, 0, 0], FL: P0, FR: P0, BL: P0, BR: P0, W: FOLD, V: FOLD, tail: TRAIL, shake: [0], jaw: [0] };
const both = (W) => ({ W, V: W });
const reared = { tilt: [-0.42, 0.05, 0.05], y: [0.03], z: [-0.05], neck: [0.12, 0.2, 0.3, 0.05], FR: [0.05, 0.42], FL: [0.05, 0.03], BL: [0.03, 0], BR: [0.02, 0], ...both(BACK), tail: LASH },
  crushed = { tilt: [0.24, 0.1, -0.06], y: [-0.075], z: [0.1], neck: [0.3, 0.1, -0.35, 0], FR: [0.24, 0], FL: [0.06, 0], BL: [-0.08, 0], BR: [-0.05, 0], ...both(HIGH), tail: STIFF },
  hunched = { tilt: [0.26, 0, 0], y: [-0.09], z: [-0.03], neck: [0.5, 0.2, -0.45, 0], FL: [0.05, 0], FR: [0.05, 0], ...both(FOLD), tail: LASH },
  recoil = { ...hunched, tilt: [0.34, 0, 0], y: [-0.13] },
  drawn = { tilt: [-0.16, 0, 0], y: [-0.03], z: [-0.07], neck: [-0.1, 0, 0.12, 0], FL: [0.05, 0], FR: [0.05, 0], ...both(BACK), tail: LASH },
  blown = { tilt: [0.16, 0, 0], y: [-0.04], z: [0.08], neck: [0.35, 0.1, -0.4, 0], FL: [0.05, 0], FR: [0.05, 0], ...both(GUST), tail: STIFF },
  closed = { tilt: [0.14, 0, 0], y: [-0.08], z: [-0.03], neck: [0.95, 0.4, 0.2, 0], ...both(SHIELD), tail: CURL },
  burst = { tilt: [-0.12, 0, 0], y: [0], z: [0.03], neck: [-0.2, -0.1, -0.1, 0], ...both(BURST), tail: STIFF, jaw: [1] },
  panting = { tilt: [-0.05, 0, 0], y: [-0.05], neck: [0.15, 0.1, 0.12, 0], ...both([0.9, 0.12, -0.05, 0.86, -0.42, -0.3, 0.35, -0.9, -0.3]), tail: TRAIL },
  roar = { tilt: [-0.24, 0, 0], y: [0.01], z: [-0.03], neck: [-0.35, -0.15, -0.3, 0], FL: [0.04, 0], FR: [0.04, 0], ...both(HIGH), tail: LASH, jaw: [1] },
  crouched = { tilt: [0.1, 0, 0], y: [-0.13], z: [-0.02], neck: [0.3, 0, -0.35, 0], ...both(HIGH), tail: STIFF },
  dive = { tilt: [0.75, 0, 0], y: [0], neck: [-0.1, 0, -0.1, 0], FL: [0.12, 0.12], FR: [0.12, 0.12], BL: [-0.16, 0.16], BR: [-0.16, 0.16], ...both(BACK), tail: STIFF },
  climb = { tilt: [-0.75, 0, 0], y: [0], neck: [-0.05, 0, 0, 0], FL: [-0.02, 0.14], FR: [-0.02, 0.14], BL: [-0.18, 0.1], BR: [-0.18, 0.1], ...both(DOWN), tail: STIFF },
  landed = { tilt: [0.2, 0, 0], y: [-0.17], z: [0.03], neck: [0.55, 0.1, -0.5, 0], FL: [0.12, 0], FR: [0.12, 0], BL: [-0.08, 0], BR: [-0.08, 0], ...both(BURST), tail: STIFF },
  weary = { tilt: [0.16, 0, 0.03], y: [-0.13], neck: [0.8, 0.35, 0.05, 0.08], FL: [0.06, 0], FR: [0.09, 0], ...both([0.85, -0.25, -0.15, 0.7, -0.62, -0.35, 0.2, -0.9, -0.4]), tail: TRAIL },
  asleep = { tilt: [0.05, 0, 0], y: [-0.215], neck: [1.05, 0.55, -0.15, 0.1], FL: [0.12, 0], FR: [0.12, 0], BL: [0.03, 0], BR: [0.03, 0], ...both(FOLD), tail: SLEEP };
export const gengjunClips = {
  claw: [[0, {}], [F(16), { ...reared, tilt: [-0.3, 0.05, 0.04], FR: [0.02, 0.24] }], [F(36), { ...reared, shake: [0.7] }], [F(46), { ...reared, tilt: [-0.48, 0.05, 0.05], FR: [0.1, 0.46], shake: [1] }], [F(53), crushed, heave], [F(58), { ...crushed, y: [-0.09], shake: [1.4] }, slam], [F(84), { ...crushed, tilt: [0.2, 0.1, -0.05] }], [F(92), { ...crushed, y: [-0.05], tilt: [0.08, 0.08, 0], shake: [0.8] }], [F(99), { FR: [0.12, 0.14], tilt: [-0.08, 0.02, 0], ...both(FOLD) }, slam], [F(118), {}]],
  rain: [[0, {}], [F(18), hunched], [F(43), { ...hunched, shake: [1.3] }], [F(47), { ...recoil, shake: [1.6] }, slam], [F(60), hunched], [F(84), drawn], [F(88), { ...drawn, shake: [0.6] }], [F(94), blown, slam], [F(104), blown], [F(122), { ...weary, y: [-0.05] }], [F(148), {}]],
  wings: [[0, {}], [F(13), closed, slam], [F(36), { ...closed, y: [-0.1] }], [F(43), { ...closed, y: [-0.14], shake: [1.2] }], [F(49), burst, slam], [F(56), { ...burst, shake: [1] }], [F(66), panting], [F(90), { ...panting, y: [-0.06], neck: [0.25, 0.15, 0.1, 0] }], [F(107), {}]],
  verdict: [[0, {}], [F(12), { ...roar, shake: [1] }, slam], [F(24), { ...roar, shake: [1.4] }], [F(39), crouched], [F(43), climb, slam], [F(78), climb], [F(85), dive], [F(113), dive], [F(116), { ...landed, shake: [2] }, slam], [F(121), { ...landed, shake: [1] }], [F(142), landed], [F(160), weary], [F(206), weary], [F(238), {}]],
  rise: [[0, asleep], [0.5, { ...asleep, neck: [0.7, 0.2, -0.3, 0], shake: [0.5] }], [1, { ...hunched, y: [-0.02], ...both(FOLD) }], [2.3, { ...hunched, y: [-0.02], ...both(FOLD) }], [2.55, { ...landed, y: [-0.1] }, slam], [2.95, { ...roar, shake: [1.6] }, slam], [3.6, { ...roar, shake: [1] }], [4.15, {}]],
};
const reel = { tilt: [-0.24, 0.12, 0.14], y: [0], z: [-0.07], neck: [-0.4, -0.2, 0.1, 0.3], FL: [0.08, 0.1], FR: [-0.03, 0], BL: [-0.05, 0], BR: [0.03, 0], ...both(WIDE), tail: LASH };

const joint = new T.Vector3(),
  slope = (a, b) => atan2(-(b[1] - a[1]), b[0] - a[0]);
function step(rig, key, goal, tilt, lift) {
  const [a, b, c, d] = legs[key].at,
    front = key[0] === 'F',
    l1 = hypot(b[0] - a[0], b[1] - a[1]),
    l2 = hypot(c[0] - b[0], c[1] - b[1]),
    s = joint.set(legs[key].x, a[1] - BODY[1], a[0] - BODY[2]).applyQuaternion(rig.bone.body.quaternion).add(rig.bone.body.position),
    dz = goal[0] - s.z,
    dy = goal[1] - s.y,
    dist = clamp(hypot(dz, dy), abs(l1 - l2) + 0.02, l1 + l2 - 0.004),
    line = atan2(-dy, dz),
    bend = acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)),
    // 前腿的肘朝後，後腿的膝朝前。
    A = line + (front ? bend : -bend),
    knee = [s.z + l1 * cos(A), s.y - l1 * sin(A)],
    foot = [s.z + dist * cos(line), s.y - dist * sin(line)],
    B = slope(knee, foot);
  rig.bone['up' + key].rotation.x = A - slope(a, b) - tilt;
  rig.bone['lo' + key].rotation.x = B - slope(b, c) - (A - slope(a, b));
  // 爪子踩平，抬起來時垂下。
  rig.bone['paw' + key].rotation.x = min(0.42, lift * 1.6) - (B - slope(b, c));
}
const RESTT = along(TAIL);
export function poseGengjun(rig, { name, t, clip, pace = 0, phase = 0, age = 0, hold = 1 }) {
  const { bone, spin } = rig;
  let now;
  if (name === 'attack' && gengjunClips[clip]) now = keyed(base, gengjunClips[clip], t);
  else if (name === 'rise') now = keyed(base, gengjunClips.rise, t);
  else {
    now = keyed(base, [[0, name === 'bound' ? asleep : {}]], 0);
    // 打呼的時候整個背慢慢起伏。
    const breath = sin(age * (name === 'bound' ? 1.05 : 1.7));
    now.y = [now.y[0] + (name === 'bound' ? 0.016 : 0.006) * breath];
    now.neck = [now.neck[0] + 0.03 * breath, now.neck[1] - 0.02 * breath, now.neck[2], now.neck[3] + (name === 'idle' ? 0.25 * sin(age * 0.4) : 0)];
    if (name === 'stagger') {
      const k = slam(clamp(t / 0.18)) * (1 - smooth((t - hold + 0.6) / 0.6)),
        fall = keyed(base, [[0, { ...reel, shake: [1] }], [0.7, { ...weary, y: [-0.19], shake: [0.3] }]], t - 0.2);
      for (const key in now) now[key] = mix(now[key], fall[key], k);
    }
  }
  // 走路：先後腳後前腳，一步一步踩，每踩一下整個身子往下一沉。
  const go = clamp(pace / 1.8);
  if (go > 0) {
    for (const [key, off] of [['BL', 0], ['FL', PI / 2], ['BR', PI], ['FR', PI * 1.5]]) {
      const a = phase + off;
      now[key] = [now[key][0] + 0.13 * sin(a) * go, now[key][1] + 0.1 * max(0, cos(a)) ** 1.3 * go];
    }
    now.y = [now.y[0] - 0.015 * abs(sin(phase * 2)) * go];
    now.tilt = [now.tilt[0] + 0.025 * sin(phase * 2) * go, now.tilt[1] + 0.05 * sin(phase) * go, now.tilt[2] + 0.045 * cos(phase) * go];
    now.neck = [now.neck[0] + 0.05 * sin(phase * 2 + 0.6) * go, now.neck[1], now.neck[2], now.neck[3] - 0.06 * sin(phase) * go];
  }
  settle(rig, now, name === 'attack' ? clip : name, age, 0.24);
  const jit = now.shake[0] * 0.0035;
  bone.body.position.set(BODY[0] + jit * sin(age * 67), BODY[1] + now.y[0] + jit * sin(age * 81), BODY[2] + now.z[0]);
  bone.body.rotation.set(...now.tilt, 'YXZ');
  // 抬起前身時，脖子把頭拉回來看著人。
  const [n0, n1, n2, yaw] = now.neck,
    keep = -now.tilt[0] * 0.55;
  bone.neck0.rotation.set(n0 + keep, yaw * 0.35, 0, 'YXZ');
  bone.neck1.rotation.set(n1, yaw * 0.35, 0, 'YXZ');
  bone.head.rotation.set(n2, yaw * 0.3, 0.02 * sin(age * 0.9), 'YXZ');
  // 尾巴從根部往尾尖一節一節地擺，不插進地裡。
  const sway = 0.1 + 0.22 * go,
    pitch = now.tilt[0];
  const T0 = now.tail.map((v, i) => {
    const n = Math.floor(i / 3);
    if (i % 3 === 0) return v + sway * sin(age * 1.3 + phase * 0.5 - n * 0.7) * (0.25 + n / 8) * (name === 'bound' ? 0.15 : 1);
    if (i % 3 === 1) return v + sin(pitch) * -now.tail[i + 1] * -1 + (name === 'bound' ? 0 : max(0, -now.y[0]) * (n < 3 ? 1.6 : 0));
    return v;
  });
  string(rig, tail, RESTT, T0);
  const flap = rig.flying ? sin(age * 7.5) : 0;
  for (const [s, W, k] of [['L', now.W, 1], ['R', now.V, -1]]) {
    const w = flap ? mix(W, flap > 0 ? HIGH : DOWN, abs(flap)) : W.map((v, i) => v + (i % 3 === 1 ? 0.025 * sin(age * 1.7 - 0.5) : 0));
    string(rig, ['wing' + s, 'outer' + s], RESTW, w, k);
    // 內側的骨指和外側掛在同一個關節上。
    string(rig, ['wing' + s, 'inner' + s], [...RESTW.slice(0, 3), ...RESTW.slice(6)], [...w.slice(0, 3), ...w.slice(6)], k);
  }
  for (const key in legs) {
    const [dz, lift] = now[key],
      c = legs[key].at[2],
      air = rig.flying ? now.y[0] : 0;
    step(rig, key, [c[0] + dz, c[1] + lift + air], now.tilt[0], lift);
  }
  spin.rotation.y = 0;
}
