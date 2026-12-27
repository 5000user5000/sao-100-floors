// 蝕星鹿神的骨架和動作。長戟接到右手，兩角之間的渾天儀自己轉。
// 尺寸以身高（到角尖）為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { bind } from './puppet-rig.js';

const { PI, hypot } = Math;
const plan = [
  { name: 'hips', parent: null, at: [0, 0.385, 0], caps: [[[-0.06, 0.39, 0], [0.06, 0.39, 0], 0.075], [[0, 0.26, 0.07], [0, 0.36, 0.075], 0.035], [[0, 0.25, -0.07], [0, 0.36, -0.075], 0.035], [[0.1, 0.29, 0.02], [0.085, 0.37, 0.01], 0.035], [[-0.1, 0.29, 0.02], [-0.085, 0.37, 0.01], 0.035]] },
  { name: 'torso', parent: 'hips', at: [0, 0.435, 0], caps: [[[0, 0.47, 0.01], [0, 0.6, 0], 0.09], [[0.08, 0.62, 0], [0.14, 0.62, -0.01], 0.045], [[-0.08, 0.62, 0], [-0.14, 0.62, -0.01], 0.045]] },
  { name: 'head', parent: 'torso', at: [0, 0.645, 0.01], caps: [[[0, 0.7, 0.02], [0, 0.72, 0.07], 0.05], [[0.05, 0.77, 0], [0.18, 0.85, -0.04], 0.04], [[-0.05, 0.77, 0], [-0.18, 0.85, -0.04], 0.04], [[0.19, 0.85, -0.04], [0.15, 0.98, -0.08], 0.05], [[-0.19, 0.85, -0.04], [-0.15, 0.98, -0.08], 0.05]] },
  { name: 'orb', parent: 'head', at: [0, 0.862, 0.02], caps: [] },
  ...both('arm', 'torso', [0.125, 0.6, -0.005], [[[0.14, 0.58, -0.005], [0.16, 0.5, -0.01], 0.045]]),
  ...both('fore', 'arm*', [0.165, 0.485, -0.01], [[[0.17, 0.465, -0.005], [0.192, 0.29, 0.02], 0.045]]),
  ...both('leg', 'hips', [0.055, 0.35, 0], [[[0.06, 0.31, 0.01], [0.066, 0.22, 0.03], 0.045]]),
  ...both('shin', 'leg*', [0.068, 0.195, 0.03], [[[0.068, 0.18, 0.025], [0.07, 0.1, -0.03], 0.035], [[0.07, 0.09, -0.03], [0.072, 0.02, 0.025], 0.04]]),
  { name: 'sword', parent: 'foreR', at: [-0.19, 0.32, 0.015], caps: [] },
];
const HAND = { L: [0.19, 0.32, 0.015], R: [-0.19, 0.32, 0.015] };
const SIZE = 0.984,
  MID = -0.276,
  EDGE = 0.1,
  SHAFT = 0.373,
  GRIP = 0.4;
export const stagBlade = { up: (0.905 - GRIP) / SIZE, out: 0.11 };
export const bindStag = (source) =>
  bind('stag', source, {
    plan,
    soft: 0.012,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count),
        [hx, hy, hz] = HAND.R;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > EDGE) {
          own[i] = 'sword';
          // 斧刃原本朝左，轉半圈讓刃口朝 +x，和其他人的武器一致。
          p.setXYZ(i, hx - (x - SHAFT) / SIZE, hy + (y - GRIP) / SIZE, hz - z / SIZE);
        } else {
          const X = (x - MID) / SIZE,
            Y = y / SIZE,
            Z = z / SIZE;
          p.setXYZ(i, X, Y, Z);
          if (hypot(X, Y - 0.862, Z - 0.02) < 0.092) own[i] = 'orb';
        }
      }
      return own;
    },
  });
const F = (n) => n / 60;
// 戟刃朝 +x。W 零是刃口朝左，負一朝下，二朝右。
const base = { H: [-0.24, 0.42, 0.1], S: [-0.12, 0.98, 0.16], W: [0.4], G: [0.23, 0.33, 0.06], grip: [0], gap: [-0.2], torso: [0.06, 0.05, 0], head: [0, 0, 0], hips: [0, 0, 0], low: [0.01], lean: [0], legs: [-0.12, 0.14, 0.14, 0.1], turn: [0], shake: [0] };
const coil = { H: [-0.2, 0.46, 0.04], S: [-0.82, 0.12, -0.55], W: [0], grip: [1], gap: [0.2], torso: [0.14, -0.85, 0], head: [0, 0.7, 0], low: [0.04], legs: [-0.4, 0.4, 0.45, 0.3] },
  swept = { H: [0.02, 0.42, 0.24], S: [0.95, -0.05, 0.3], W: [0.05], grip: [1], gap: [-0.2], torso: [0.24, 0.65, 0], head: [0, -0.5, 0], low: [0.06], lean: [0.05], legs: [-0.65, 0.55, 0.55, 0.2] },
  level = { H: [-0.17, 0.45, -0.1], S: [0.05, 0.02, 1], W: [-1], grip: [1], gap: [0.22], torso: [0.16, -0.65, 0], head: [0, 0.6, 0], low: [0.05], lean: [-0.06], legs: [-0.45, 0.45, 0.5, 0.35] },
  thrust = { H: [-0.04, 0.46, 0.34], S: [0.02, -0.02, 1], W: [-1], grip: [1], gap: [-0.18], torso: [0.36, 0.35, 0], head: [-0.2, -0.3, 0], low: [0.07], lean: [0.1], legs: [-0.95, 0.7, 0.75, 0.2] },
  raised = { H: [0, 0.8, 0.05], S: [0, 0.55, -0.83], W: [-1], grip: [1], gap: [-0.16], torso: [-0.25, 0, 0], head: [0.15, 0, 0], low: [0], legs: [-0.25, 0.3, 0.15, 0.15] },
  slammed = { H: [0, 0.33, 0.32], S: [0, -0.3, 0.95], W: [-1], grip: [1], gap: [-0.18], torso: [0.55, 0, 0], head: [-0.2, 0, 0], low: [0.07], lean: [0.08], legs: [-0.8, 0.6, 0.75, 0.3] },
  planted = { H: [-0.16, 0.36, 0.24], S: [0, 1, 0.02], W: [0.4], grip: [0], G: [0.3, 0.52, 0.2], torso: [0.02, 0.1, 0], head: [-0.15, 0, 0], low: [0.02], legs: [-0.2, 0.25, 0.25, 0.15] },
  barred = { H: [-0.19, 0.5, 0.24], S: [0.97, 0.22, 0], W: [-0.4], grip: [1], gap: [0.36], torso: [0.12, 0, 0], head: [0, 0, 0], low: [0.05], legs: [-0.5, 0.4, 0.55, 0.35] },
  spent = { H: [-0.18, 0.42, 0.22], S: [-0.05, 1, 0.1], W: [0], grip: [0], G: [0.14, 0.24, 0.18], torso: [0.5, 0.05, 0.04], head: [0.4, 0, 0], low: [0.09], legs: [-0.95, 0.45, 1, 0.75] };
const spin = (o, turn) => ({ ...o, turn: [turn] });
export const clips = {
  moon: [[0, {}], [F(26), coil, smooth], [F(40), { ...coil, torso: [0.18, -1, 0] }, smooth], [F(49), swept, heave], [F(54), swept], [F(66), level, smooth], [F(74), thrust, heave], [F(92), thrust], [F(128), {}, smooth]],
  compass: [[0, {}], [F(30), coil, smooth], [F(38), { ...coil, turn: [-0.3] }, smooth], [F(50), spin(swept, 2 * PI), heave], [F(66), spin(swept, 4 * PI), slam], [F(80), spin(raised, 4 * PI), smooth], [F(86), spin(raised, 4 * PI)], [F(92), spin({ ...slammed, shake: [0.6] }, 4 * PI), heave], [F(114), spin(slammed, 4 * PI)], [F(156), { turn: [4 * PI] }, smooth]],
  orbit: [[0, {}], [F(18), { ...planted, H: [-0.16, 0.58, 0.2] }, smooth], [F(29), { ...planted, shake: [0.7] }, heave], [F(150), { ...planted, shake: [0.3] }], [F(164), spent, smooth], [F(180), spent], [F(196), {}, smooth]],
  starlight: [[0, {}], [F(28), level, smooth], [F(66), { ...level, shake: [0.8], lean: [-0.08] }, smooth], [F(72), { ...level, H: [-0.13, 0.45, 0.02], lean: [0] }, heave], [F(78), { ...level, H: [-0.18, 0.47, -0.14], torso: [0, -0.7, 0], lean: [-0.1] }, slam], [F(98), { ...spent, low: [0.05] }, smooth], [F(128), {}, smooth]],
  ratchet: [[0, {}], [F(14), barred, slam], [F(96), { ...barred, shake: [0.15] }], [F(110), {}, smooth]],
};
export const poseStag = createPoser({
  base,
  clips,
  hand: HAND,
  bound: {},
  reel: { H: [-0.33, 0.5, -0.05], S: [-0.7, 0.6, -0.4], G: [0.33, 0.5, -0.05], torso: [-0.35, 0.2, 0.1], head: [-0.3, 0.2, 0], lean: [-0.07], legs: [0.35, -0.3, 0.2, 0.5] },
  spent,
  heft: 0.9,
  stride: 0.5,
  // 蓄力時渾天儀轉得快，失衡時卡住不動。
  extra(rig, now, age, name) {
    const step = Math.min(0.1, Math.max(0, age - (rig.spun ?? age)));
    rig.spun = age;
    rig.wheel = (rig.wheel ?? 0) + step * (name === 'attack' ? 7 : name === 'stagger' ? 0 : 1.1);
    rig.bone.orb.rotation.set(0.35, rig.wheel, 0, 'XYZ');
  },
});
