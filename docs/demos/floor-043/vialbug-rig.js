// 雙針藥罐蟲的骨架和動作。背殼和藥罐是一整塊，頭、兩支打針的手臂和兩條短腿各自會動。
// 尺寸以身高為一，面向 +z，左手在 +x。外置模型以總寬為一，載入時先換算。
import { both, slam, smooth } from './blade-rig.js';
import { clamp, keyed, mix, settle, string } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, abs, max, exp } = Math;
const SIZE = 0.66,
  MID = -0.06,
  at = (x, y, z) => [x / SIZE, y / SIZE, (z - MID) / SIZE];
const ELBOW = [0.232, 0.4, -0.078],
  NEEDLE = [0.5, 0, 0.3];
const plan = [
  { name: 'torso', parent: null, at: at(0, 0.24, -0.08), caps: [] },
  { name: 'head', parent: 'torso', at: at(0, 0.54, -0.03), caps: [] },
  ...both('arm', 'torso', at(0.14, 0.475, -0.085), []),
  ...both('fore', 'arm*', at(...ELBOW), []),
  ...both('leg', 'torso', at(0.135, 0.195, -0.155), []),
  ...both('shin', 'leg*', at(0.165, 0.132, -0.13), []),
];
// 每個頂點歸哪一塊。各塊之間本來就是球形的關節，硬轉也不露縫。
function owner(x, y, z) {
  const a = abs(x),
    side = x > 0 ? 'L' : 'R';
  if ((a > 0.187 && y >= 0.2) || a > 0.24) return ((a - ELBOW[0]) * 0.62 + (ELBOW[1] - y) * 0.78 > 0 ? 'fore' : 'arm') + side;
  if ((a > 0.1 && y > 0.42 && y < 0.512 && z > -0.13 && z < -0.03) || (a > 0.15 && y > 0.38 && y < 0.512 && z > -0.125)) return 'arm' + side;
  if ((y > 0.5 && z > -0.012) || (y > 0.45 && z > 0.085)) return 'head';
  if (y < 0.1 || (y < 0.205 && a > 0.105 + max(0, y - 0.15) * 0.6 && z < -0.09)) return (y < 0.135 ? 'shin' : 'leg') + side;
  return 'torso';
}
export const bindVialbug = (source) =>
  bind('vialbug', source, {
    plan,
    prep(geo) {
      const p = geo.attributes.position,
        own = [];
      for (let i = 0; i < p.count; i++) {
        const v = [p.getX(i), p.getY(i), p.getZ(i)];
        own.push(owner(...v));
        p.setXYZ(i, ...at(...v));
      }
      return own;
    },
  });

// ---- 姿勢 ----
// L、R 是上臂和針尖指的方向。low 是蹲低多少，lean 是往前送多少，tilt 是整隻的俯仰、轉身、側傾。
const rest = { up: [0.092, -0.075, 0.007], out: NEEDLE.map((v, i) => v - ELBOW[i]) };
const REST = [...rest.up, ...rest.out];
const flip = ([a, b, c, d, e, f]) => [-a, b, c, -d, e, f];
const pair = (v) => ({ L: v, R: flip(v) });
const base = { ...pair([0.75, -0.6, 0.1, 0.42, -0.72, 0.56]), tilt: [0, 0, 0], head: [0, 0, 0], legs: [0, 0, 0, 0], low: [0], lean: [0], shake: [0] };
const poised = pair([0.7, -0.3, 0.45, 0.12, -0.1, 0.98]);
const clips = {
  jab: {
    wind: [
      [0, poised],
      [0.6, { L: [0.75, -0.1, -0.6, 0.15, -0.02, 0.98], R: [-0.7, -0.25, 0.4, -0.1, -0.1, 0.98], tilt: [-0.12, 0.42, 0], low: [0.06], legs: [-0.4, 0.35, 0.5, 0.25] }],
      [1, { L: [0.72, 0.02, -0.68, 0.12, 0, 0.99], R: [-0.7, -0.2, 0.4, -0.1, -0.05, 0.98], tilt: [-0.16, 0.6, 0], low: [0.08], lean: [-0.06], legs: [-0.5, 0.4, 0.6, 0.3], shake: [0.5] }],
    ],
    go: [
      [0.05, { L: [0.25, -0.05, 0.96, -0.08, -0.12, 0.99], R: [-0.75, -0.1, -0.6, -0.12, 0, 0.99], tilt: [0.22, -0.5, 0], lean: [0.3], legs: [0.5, -0.6, 0.2, 0.5] }],
      [0.16, { L: [0.25, -0.05, 0.96, -0.08, -0.12, 0.99], R: [-0.75, 0, -0.66, -0.12, 0, 0.99], tilt: [0.2, -0.55, 0], lean: [0.3], legs: [0.5, -0.6, 0.2, 0.5] }],
      [0.27, { R: [-0.25, -0.05, 0.96, 0.08, -0.12, 0.99], L: [0.75, -0.1, -0.6, 0.12, 0, 0.99], tilt: [0.24, 0.55, 0], lean: [0.46], legs: [-0.6, 0.5, 0.5, 0.2] }],
      [0.42, { R: [-0.25, -0.05, 0.96, 0.08, -0.12, 0.99], L: [0.75, -0.1, -0.6, 0.12, 0, 0.99], tilt: [0.24, 0.55, 0], lean: [0.46], legs: [-0.6, 0.5, 0.5, 0.2] }],
      [0.85, poised, smooth],
    ],
  },
  mist: {
    wind: [
      [0, poised],
      [0.7, { ...pair([0.85, 0.1, -0.5, 0.7, -0.35, 0.6]), tilt: [-0.34, 0, 0], head: [-0.3, 0, 0], low: [0.03], legs: [-0.2, 0.2, 0.3, 0.2], shake: [0.6] }],
      [1, { ...pair([0.85, 0.2, -0.5, 0.7, -0.3, 0.6]), tilt: [-0.42, 0, 0], head: [-0.36, 0, 0], low: [0.05], legs: [-0.25, 0.25, 0.4, 0.25], lean: [-0.08], shake: [1.4] }],
    ],
    go: [
      [0.08, { ...pair([0.8, -0.3, 0.3, 0.75, -0.4, 0.5]), tilt: [0.3, -0.24, 0], head: [0.18, 0, 0], low: [0.05], lean: [0.12], legs: [0.3, -0.3, 0.2, 0.3], shake: [1.2] }],
      [0.3, { ...pair([0.8, -0.3, 0.3, 0.75, -0.4, 0.5]), tilt: [0.26, 0, 0], head: [0.15, 0, 0], low: [0.05], lean: [0.12], legs: [0.3, -0.3, 0.2, 0.3], shake: [1.2] }, smooth],
      [0.62, { ...pair([0.8, -0.3, 0.3, 0.75, -0.4, 0.5]), tilt: [0.28, 0.26, 0], head: [0.18, 0, 0], low: [0.05], lean: [0.12], legs: [0.3, -0.3, 0.2, 0.3], shake: [1] }, smooth],
      [1.1, poised, smooth],
    ],
  },
};
export function poseVialbug(rig, { name, t, wind = 1, clip, pace = 0, phase = 0, age = 0, hold = 1 }) {
  const { bone, rest: home } = rig;
  let now;
  if (name === 'attack' && clips[clip]) {
    const c = clips[clip];
    now = t < wind ? keyed(base, c.wind, t / wind) : keyed(base, [[0, c.wind.at(-1)[1]], ...c.go.map(([s, o, e = slam]) => [s, o, e])], t - wind);
  } else {
    const calm = ['idle', 'pop', 'sat'].includes(name),
      go = clamp(pace / 1.6),
      step = sin(phase);
    now = keyed(base, [[0, calm ? {} : poised]], 0);
    // 滿肚子藥水，走路左右搖，停下來也微微晃。
    now.tilt = [0.02 * sin(age * 1.7) + 0.1 * go * clamp(pace / 4), 0.1 * step * go, 0.13 * step * go + 0.02 * sin(age * 1.1)];
    now.head = [0.06 * sin(age * 1.3), (calm ? 0.34 : 0.08) * sin(Math.floor(age * 0.9) * 2.3 + smooth(((age * 0.9) % 1) * 4) * 2.3) * (1 - go * 0.6), 0];
    now.legs = [-0.62 * step * go, 0.62 * step * go, 0.75 * max(0, -cos(phase)) * go, 0.75 * max(0, cos(phase)) * go];
    now.low = [-0.02 * abs(step) * go + 0.008 * sin(age * 1.7)];
    if (name === 'drip') {
      // 兩支針舉高，一起紮進督軍的盔甲。
      const k = smooth(t / 0.35),
        push = 0.5 + 0.5 * sin(t * 7);
      for (const [key, v] of Object.entries({ ...pair([0.4, 0.35, 0.8, -0.12, 0.35, 0.93]), tilt: [-0.1 + 0.08 * push, 0, 0], head: [-0.35, 0, 0], lean: [0.05 + 0.05 * push], shake: [0.8], legs: [0.15, -0.25, 0.05, 0.2] })) now[key] = mix(now[key], v, k);
    }
    if (name === 'stagger') {
      const k = slam(clamp(t / 0.12)) * (1 - smooth((t - hold + 0.3) / 0.3)),
        sway = sin(t * 10) * exp(-t * 2);
      for (const [key, v] of Object.entries({ ...pair([0.95, 0.35, -0.2, 0.8, 0.3, 0.2]), tilt: [-0.42 + 0.1 * sway, 0.15 * sway, 0.2 * sway], head: [-0.4, 0.3 * sway, 0], lean: [-0.12], legs: [-0.7, -0.45, 0.4, 0.3], low: [0.02], shake: [0.5 * exp(-t)] })) now[key] = mix(now[key], v, k);
    }
  }
  settle(rig, now, name === 'attack' ? clip : name, age, 0.15);
  const jit = now.shake[0] * 0.005;
  bone.torso.position.set(home.torso[0] + jit * sin(age * 79), home.torso[1] - now.low[0] + jit * sin(age * 93), home.torso[2] + now.lean[0]);
  bone.torso.rotation.set(...now.tilt, 'YXZ');
  bone.head.rotation.set(...now.head, 'YXZ');
  string(rig, ['armL', 'foreL'], REST, now.L);
  string(rig, ['armR', 'foreR'], flip(REST), now.R);
  ['L', 'R'].forEach((s, i) => {
    // 腿不跟著身體前後仰。
    bone['leg' + s].rotation.set(now.legs[i] - now.tilt[0] * 0.8, 0, -now.tilt[2] * 0.7);
    bone['shin' + s].rotation.x = now.legs[i + 2];
  });
}
export const vialbugClips = Object.keys(clips);
