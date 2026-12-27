// 判罪鴉羽的骨架和動作。外置模型是一整塊，香爐連枷立在身旁：載入以後綁上骨頭，把連枷接到右手，鎖鏈分成三節。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { T } from './kit.js';
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { clamp, fan } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, abs, hypot, PI } = Math;
const F = (n) => n / 60,
  SIZE = 0.6227,
  MID = -0.1215,
  EDGE = 0.3,
  // 連枷的木柄、握點，還有鎖鏈的幾個折點。
  SHAFT = 0.355,
  GRIP = 0.225,
  LINKS = [[0.36, 0.486], [0.452, 0.448], [0.4575, 0.345], [0.4595, 0.1]],
  at = (x, y, z) => [x / SIZE, y / SIZE, z / SIZE];
const HAND = { L: at(0.13, 0.232, 0.016), R: at(-0.13, 0.232, 0.016) };
const held = ([x, y], z = 0.004) => [HAND.R[0] + (x - SHAFT) / SIZE, HAND.R[1] + (y - GRIP) / SIZE, HAND.R[2] + (z - 0.004) / SIZE];
const links = ['link0', 'link1', 'link2'];
const plan = [
  { name: 'hips', parent: null, at: at(0, 0.325, -0.002), caps: [[at(0, 0.27, 0), at(0, 0.33, 0), 0.05]] },
  { name: 'torso', parent: 'hips', at: at(0, 0.35, -0.002), caps: [[at(0, 0.37, 0.005), at(0, 0.44, 0), 0.04], [at(-0.05, 0.44, 0), at(0.05, 0.44, 0), 0.028]] },
  { name: 'head', parent: 'torso', at: at(0, 0.47, -0.004), caps: [[at(0, 0.5, 0.012), at(0, 0.59, 0.01), 0.032]] },
  ...both('arm', 'torso', at(0.064, 0.435, 0.002), [[at(0.066, 0.41, 0.002), at(0.08, 0.36, 0), 0.014]]),
  ...both('fore', 'arm*', at(0.086, 0.345, 0), [[at(0.09, 0.335, 0.002), at(0.132, 0.215, 0.018), 0.014]]),
  ...both('leg', 'hips', at(0.032, 0.3, -0.004), [[at(0.032, 0.27, -0.004), at(0.032, 0.18, -0.004), 0.012]]),
  ...both('shin', 'leg*', at(0.032, 0.165, -0.004), [[at(0.032, 0.15, -0.004), at(0.034, 0.02, 0), 0.016]]),
  ...both('wing', 'torso', at(0.04, 0.462, -0.036), []),
  ...both('tip', 'wing*', at(0.118, 0.52, -0.048), []),
  { name: 'sword', parent: 'foreR', at: HAND.R, caps: [] },
  ...links.map((name, i) => ({ name, parent: i ? links[i - 1] : 'sword', at: held(LINKS[i]), caps: [] })),
];
export const bindGallows = (source) =>
  bind('gallows', source, {
    plan,
    soft: 0.008,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > EDGE) {
          p.setXYZ(i, ...held([x, y], z));
          own[i] = x < 0.374 ? 'sword' : y < 0.345 ? 'link2' : y < 0.438 ? 'link1' : 'link0';
          continue;
        }
        const u = x - MID,
          a = abs(u),
          s = u > 0 ? 'L' : 'R';
        p.setXYZ(i, ...at(u, y, z));
        if (z < -0.02 && y > 0.35 && a > 0.045 + (y < 0.46 ? 0.01 : 0)) {
          const k = smooth((a - 0.1) / 0.035);
          own[i] = [['wing' + s, 1 - k], ['tip' + s, k]];
        } else if (y > 0.485 || (y > 0.468 && a < 0.034)) own[i] = 'head';
        // 鳥籠和裡頭的黑晶跟著腰，籠子裡看得到的兩條腿照走。
        else if (y < 0.126 && a < 0.06) own[i] = 'shin' + s;
        else if (y < 0.345 && a < 0.078) {
          const leg = hypot(a - 0.032, z + 0.004) < 0.0165 && y < 0.31;
          own[i] = leg ? (y < 0.165 ? 'shin' : 'leg') + s : 'hips';
        } else if (y < 0.345) own[i] = 'fore' + s;
      }
      return own;
    },
  });

// ---- 姿勢 ----
// C 是鎖鏈三節各自的方向，沒寫就是往下垂。wings 是翅膀的上揚、後掠、外節收合。
const all = (d) => [...d, ...d, ...d],
  HANG = all([0, -1, 0]);
const base = { H: [-0.25, 0.44, 0.1], S: [-0.22, 0.95, 0.2], W: [0], G: [0.21, 0.42, 0.1], grip: [0], gap: [-0.14], C: HANG, torso: [0.1, 0.1, 0], head: [-0.05, -0.1, 0.06], hips: [0, 0, 0], low: [0.01], lean: [0], legs: [-0.12, 0.12, 0.14, 0.12], turn: [0], shake: [0], wings: [-0.25, 0.55, 0.5] };
const cockR = { H: [-0.28, 0.62, -0.06], S: [-0.72, 0.6, -0.36], C: [-0.8, -0.2, -0.55, -0.6, -0.7, -0.4, -0.3, -0.9, -0.3], torso: [0, -0.8, 0], head: [0, 0.65, 0.1], legs: [0.3, -0.45, 0.2, 0.4], low: [0.03], wings: [0.2, 0.3, 0.2] },
  whipL = { H: [0.04, 0.5, 0.24], S: [0.82, 0.05, 0.56], C: [0.75, 0.02, 0.65, 0.9, 0, 0.42, 0.98, -0.05, 0.15], torso: [0.24, 0.75, 0], head: [-0.05, -0.6, -0.1], legs: [-0.55, 0.45, 0.45, 0.2], low: [0.05], lean: [0.04], wings: [0.05, 0.8, 0.5] },
  trailL = { ...whipL, H: [0.1, 0.55, 0.14], S: [0.86, 0.4, 0.02], C: [0.9, -0.2, -0.3, 0.6, -0.55, -0.55, 0.2, -0.85, -0.45], torso: [0.12, 0.95, 0], wings: [0.25, 0.3, 0.2] },
  whipR = { H: [-0.26, 0.5, 0.17], S: [-0.8, 0.02, 0.6], C: [-0.72, 0, 0.7, -0.9, 0, 0.42, -0.98, -0.05, 0.12], torso: [0.28, -0.7, 0], head: [-0.05, 0.55, 0.1], legs: [0.45, -0.6, 0.2, 0.5], low: [0.06], lean: [0.06], wings: [0, 0.85, 0.5] };
const hoist = { H: [-0.04, 0.88, 0.02], S: [0, 0.75, -0.66], grip: [1], C: [0, -0.2, -0.98, 0, -0.75, -0.65, 0, -0.96, -0.25], torso: [-0.24, 0, 0], head: [0.1, 0, 0], legs: [-0.3, 0.3, 0.2, 0.2], low: [-0.02], wings: [0.55, -0.1, -0.1] },
  pound = { H: [-0.04, 0.42, 0.26], S: [0, 0.12, 0.99], grip: [1], C: [0, -0.45, 0.9, 0, -0.8, 0.6, 0, -0.9, 0.42], torso: [0.6, 0, 0], head: [-0.25, 0, 0], legs: [-0.9, 0.5, 1, 0.6], low: [0.1], lean: [0.06], wings: [-0.2, 0.4, 0.2] };
const crouch = { H: [-0.24, 0.36, 0.1], S: [-0.4, 0.85, 0.3], torso: [0.45, 0, 0], head: [-0.1, 0, 0], legs: [-0.95, 0.35, 1.35, 1], low: [0.11], wings: [0.55, 0.1, 0] },
  aloft = { H: [-0.3, 0.6, 0.05], S: [-0.5, 0.8, 0.2], G: [0.32, 0.6, 0.05], torso: [0.12, 0, 0], head: [0.32, 0, 0.12], legs: [0.12, 0.3, 0.35, 0.6], low: [0], wings: [0.35, -0.1, -0.1] },
  toss = { ...aloft, H: [-0.12, 0.34, 0.2], S: [-0.2, -0.5, 0.84], C: all([0, -0.9, 0.4]), torso: [0.5, 0.1, 0], wings: [0.6, 0, -0.1] },
  drop = { H: [-0.2, 0.44, 0.16], S: [-0.3, 0.9, 0.3], torso: [0.5, 0, 0], head: [0, 0, 0], legs: [-0.8, 0.4, 1.1, 0.8], low: [0.1], wings: [0.4, 0.2, 0.1] },
  doubled = { H: [-0.2, 0.38, 0.16], S: [-0.2, 0.92, 0.35], G: [0.1, 0.34, 0.16], torso: [0.62, 0.05, 0.05], head: [0.35, 0, 0.15], legs: [-0.95, 0.4, 1.15, 0.8], low: [0.12], wings: [-0.55, 0.7, 0.8] },
  judge = { H: [-0.26, 0.5, 0.1], S: [-0.15, 0.97, 0.15], G: [0.16, 0.66, 0.24], torso: [0.02, 0.1, 0], head: [0.15, -0.05, 0.2], wings: [0.2, 0.2, 0.1] };
export const gallowsClips = {
  lash: [[0, {}], [F(20), cockR, smooth], [F(32), { ...cockR, shake: [0.5] }], [F(38), whipL, slam], [F(46), whipL], [F(60), trailL, smooth], [F(70), { ...trailL, shake: [0.5] }], [F(76), whipR, slam], [F(86), whipR], [F(98), { ...doubled, low: [0.07] }, smooth], [F(122), {}, smooth]],
  incense: [[0, {}], [F(26), hoist, smooth], [F(48), { ...hoist, shake: [0.9] }], [F(54), { ...pound, shake: [1.2] }, slam], [F(66), pound], [F(84), { ...pound, torso: [0.5, 0, 0], shake: [0.6] }], [F(116), {}, smooth]],
  dirge: [[0, {}], [F(16), { ...crouch, shake: [0.6] }, smooth], [F(24), crouch], [F(30), aloft, slam], [F(48), aloft], [F(54), toss, slam], [F(60), aloft], [F(64), toss, slam], [F(70), aloft], [F(74), toss, slam], [F(90), { ...aloft, wings: [0.5, -0.1, -0.1] }, smooth], [F(110), aloft], [F(119), { ...drop, shake: [1.2] }, slam], [F(136), doubled, smooth], [F(172), doubled], [F(196), {}, smooth]],
  seized: [[0, aloft], [F(110), aloft], [F(119), { ...drop, shake: [1.2] }, slam], [F(140), judge, smooth], [F(290), { ...judge, shake: [0.4] }], [F(330), {}, smooth]],
  rise: [[0, {}], [1, {}]],
};
const Y = new T.Vector3(0, 1, 0),
  a = new T.Vector3(),
  b = new T.Vector3(),
  staff = new T.Quaternion(),
  last = new T.Quaternion(),
  now_ = new T.Quaternion(),
  back = new T.Quaternion(),
  roll = new T.Quaternion();
const REST = links.map((_, i) => [LINKS[i + 1][0] - LINKS[i][0], LINKS[i + 1][1] - LINKS[i][1], 0]);
const step = createPoser({
  base,
  clips: gallowsClips,
  hand: HAND,
  bound: {},
  reel: { H: [-0.36, 0.54, -0.08], S: [-0.8, 0.35, -0.45], G: [0.32, 0.58, -0.08], C: all([-0.4, -0.7, -0.6]), torso: [-0.38, 0.25, 0.14], head: [-0.4, 0.2, 0.2], lean: [-0.06], legs: [0.4, -0.35, 0.3, 0.6], wings: [0.5, -0.2, 0.1] },
  spent: doubled,
  heft: 0.4,
  stride: 0.42,
  extra(rig, now, age) {
    fan(rig, now.wings, rig.flying ? 0.42 * sin(age * 8) : 0.04 * sin(age * 1.6));
    // 鎖鏈的方向以整個人為準，要先扣掉手腕帶著的轉動。
    staff.setFromUnitVectors(Y, a.set(...now.S).normalize()).multiply(roll.setFromAxisAngle(Y, (now.W[0] * PI) / 2));
    last.copy(staff);
    const swing = sin(age * 2.3) * 0.07;
    links.forEach((k, i) => {
      a.set(...REST[i]).normalize();
      b.set(now.C[i * 3] + swing * (i + 1) * 0.5, now.C[i * 3 + 1], now.C[i * 3 + 2] + 0.05 * sin(age * 1.7 - i * 0.5)).normalize();
      now_.setFromUnitVectors(a, b);
      rig.bone[k].quaternion.copy(back.copy(last).invert()).multiply(now_);
      last.copy(now_);
    });
  },
});
export const poseGallows = (rig, state) => step(rig, state);
