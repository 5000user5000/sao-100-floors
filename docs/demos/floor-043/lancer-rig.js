// 白瓷王庭槍騎的骨架和動作。兩條反關節的蹄足，一條長尾，槍立在身旁：載入以後綁上骨頭，把槍接到右手。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { stand } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, abs, max } = Math;
const F = (n) => n / 60,
  MID = -0.265,
  DEEP = 0.16,
  EDGE = 0.2,
  SHAFT = 0.398,
  GRIP = 0.4;
const HAND = { L: [0.18, 0.4, 0.04], R: [-0.18, 0.4, 0.04] };
const plan = [
  { name: 'hips', parent: null, at: [0, 0.5, 0], caps: [[[-0.03, 0.49, 0], [0.03, 0.49, 0], 0.06]] },
  { name: 'torso', parent: 'hips', at: [0, 0.56, 0], caps: [[[0, 0.62, 0], [0, 0.73, 0], 0.075], [[-0.06, 0.74, 0], [0.06, 0.74, 0], 0.045]] },
  { name: 'head', parent: 'torso', at: [0, 0.8, 0.01], caps: [[[0, 0.86, 0.02], [0, 0.87, 0.12], 0.04], [[0, 0.92, 0], [0, 1, -0.01], 0.05]] },
  ...both('arm', 'torso', [0.115, 0.74, 0], [[[0.125, 0.73, 0], [0.152, 0.59, -0.02], 0.036]]),
  ...both('fore', 'arm*', [0.155, 0.57, -0.02], [[[0.158, 0.555, -0.015], [0.185, 0.36, 0.05], 0.034]]),
  ...both('leg', 'hips', [0.06, 0.46, 0], [[[0.062, 0.44, 0.01], [0.065, 0.32, 0.06], 0.045]]),
  ...both('shin', 'leg*', [0.065, 0.3, 0.07], [[[0.066, 0.29, 0.06], [0.07, 0.21, -0.05], 0.028]]),
  ...both('hock', 'shin*', [0.07, 0.2, -0.06], [[[0.07, 0.19, -0.057], [0.07, 0.1, -0.035], 0.024]]),
  ...both('hoof', 'hock*', [0.07, 0.08, -0.03], [[[0.07, 0.06, -0.02], [0.07, 0.02, 0.03], 0.034]]),
  { name: 'tail0', parent: 'hips', at: [0, 0.52, -0.05], caps: [[[0, 0.51, -0.07], [0, 0.47, -0.16], 0.022]] },
  { name: 'tail1', parent: 'tail0', at: [0, 0.455, -0.18], caps: [[[0, 0.45, -0.19], [0, 0.38, -0.3], 0.02]] },
  { name: 'tail2', parent: 'tail1', at: [0, 0.37, -0.32], caps: [[[0, 0.36, -0.33], [0, 0.27, -0.46], 0.02]] },
  { name: 'sword', parent: 'foreR', at: HAND.R, caps: [] },
];
export const bindLancer = (source) =>
  bind('lancer', source, {
    plan,
    soft: 0.009,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      let gz = 0,
        k = 0;
      for (let i = 0; i < p.count; i++) if (p.getX(i) > EDGE && abs(p.getY(i) - GRIP) < 0.12) ((gz += p.getZ(i)), k++);
      gz /= k || 1;
      const [hx, hy, hz] = HAND.R;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > EDGE) {
          own[i] = 'sword';
          p.setXYZ(i, hx + x - SHAFT, hy + y - GRIP, hz + z - gz);
        } else p.setXYZ(i, x - MID, y, z - DEEP);
      }
      return own;
    },
  });

// ---- 姿勢 ----
// hoofs 是兩隻蹄多踮多少。tail 是尾巴的上揚、左右。gap 是左手在槍桿上離右手多遠。
const base = { H: [-0.2, 0.5, 0.1], S: [-0.12, 0.97, 0.2], W: [0], G: [0.17, 0.46, 0.12], grip: [0], gap: [-0.2], torso: [0.06, 0.12, 0], head: [-0.04, -0.1, 0], hips: [0, 0, 0], low: [0.01], lean: [0], legs: [-0.12, 0.14, 0.1, 0.08], turn: [0], shake: [0], tail: [0.1, 0] };
const level = { S: [0.06, 0.02, 1], grip: [1], gap: [-0.24] };
const ready = { ...level, H: [-0.13, 0.55, -0.02], torso: [0.12, -0.6, 0], head: [0, 0.52, 0], low: [0.04], lean: [-0.04], legs: [-0.5, 0.42, 0.45, 0.3], tail: [0.35, -0.25] },
  jab = { ...level, H: [-0.03, 0.57, 0.36], torso: [0.3, 0.4, 0], head: [-0.2, -0.3, 0], low: [0.055], lean: [0.1], legs: [-0.85, 0.62, 0.6, 0.12], tail: [0.55, 0.15] },
  wide = { ...level, H: [-0.26, 0.56, 0], S: [-0.86, 0.1, -0.5], gap: [-0.16], torso: [0.08, -0.95, 0], head: [0, 0.75, 0], low: [0.03], legs: [-0.35, 0.4, 0.3, 0.3], tail: [0.3, -0.6] },
  swept = { ...level, H: [0.08, 0.5, 0.26], S: [0.9, -0.02, 0.44], gap: [-0.16], torso: [0.22, 0.85, 0], head: [-0.05, -0.7, 0], low: [0.05], lean: [0.04], legs: [-0.6, 0.5, 0.45, 0.2], tail: [0.35, 0.7] },
  poised = { H: [-0.06, 0.78, 0.14], S: [0, 0.98, -0.18], grip: [1], gap: [-0.17], torso: [-0.18, 0, 0], head: [0.12, 0, 0], low: [-0.01], legs: [-0.7, 0.2, 0.75, 0.15], tail: [0.2, 0] },
  stamped = { H: [-0.05, 0.42, 0.24], S: [0, 0.99, 0.1], grip: [1], gap: [-0.12], torso: [0.36, 0, 0], head: [-0.15, 0, 0], low: [0.07], lean: [0.03], legs: [-0.7, 0.35, 0.8, 0.5], tail: [0.6, 0] },
  coiled = { ...ready, H: [-0.16, 0.52, -0.14], torso: [0.34, -0.8, 0], head: [-0.14, 0.7, 0], low: [0.12], lean: [-0.1], legs: [-0.95, 0.55, 1.05, 0.75], tail: [0.75, -0.2] },
  pierce = { ...jab, H: [-0.01, 0.58, 0.4], torso: [0.46, 0.45, 0], head: [-0.34, -0.32, 0], low: [0.07], lean: [0.14], legs: [-1, 0.85, 0.55, 0.2], tail: [0.25, 0] },
  torn = { ...level, H: [-0.2, 0.66, 0.04], S: [0.45, 0.35, 0.82], torso: [-0.12, -0.55, 0.06], head: [0, 0.45, 0], low: [0.02], legs: [-0.4, 0.4, 0.3, 0.25], tail: [0.3, -0.6] },
  bar = { H: [-0.13, 0.62, 0.2], S: [0.96, 0.18, 0.2], grip: [1], gap: [0.26], torso: [0.1, 0, 0], head: [0.1, 0, 0], low: [0.05], legs: [-0.45, 0.4, 0.5, 0.4], lean: [-0.02], tail: [0.4, 0] },
  shove = { ...bar, H: [-0.13, 0.6, 0.36], torso: [0.32, 0, 0], low: [0.06], lean: [0.1], legs: [-0.85, 0.6, 0.6, 0.15], tail: [0.55, 0] },
  proud = { H: [-0.3, 0.78, 0.06], S: [-0.12, 0.99, 0.05], grip: [0], G: [0.32, 0.6, 0.1], torso: [-0.22, 0, 0], head: [-0.36, 0, 0], low: [-0.01], legs: [-0.15, 0.15, 0.1, 0.1], tail: [0.8, 0] };
export const lancerClips = {
  court: [[0, {}], [F(22), ready, smooth], [F(30), { ...ready, H: [-0.14, 0.55, -0.08], lean: [-0.06] }, smooth], [F(34), jab, slam], [F(42), jab], [F(56), wide, smooth], [F(60), wide], [F(65), swept, slam], [F(72), swept], [F(88), poised, smooth], [F(92), { ...poised, H: [-0.06, 0.82, 0.12] }], [F(96), stamped, heave], [F(118), { ...stamped, shake: [0.2] }], [F(140), {}, smooth]],
  star: [[0, {}], [F(20), coiled, smooth], [F(46), { ...coiled, shake: [0.9] }], [F(50), { ...coiled, low: [0.14] }], [F(57), pierce, slam], [F(70), { ...pierce, shake: [0.4] }], [F(80), torn, slam], [F(96), torn], [F(120), { ...torn, low: [0.05], torso: [0.24, -0.1, 0], head: [0.1, 0.05, 0] }, smooth], [F(142), {}, smooth]],
  ribs: [[0, {}], [F(12), bar, slam], [F(90), bar], [F(100), {}, smooth]],
  repel: [[0, bar], [F(16), { ...bar, H: [-0.13, 0.6, 0.12], torso: [0.02, 0, 0], low: [0.08], lean: [-0.06] }, smooth], [F(29), shove, heave], [F(46), shove], [F(84), {}, smooth]],
  crown: [[0, {}], [F(26), { ...stamped, low: [0.04] }, smooth], [F(38), { ...proud, shake: [0.8] }, slam], [F(66), { ...proud, shake: [0.3] }], [F(92), {}, smooth]],
  rise: [[0, {}], [1, {}]],
};
const step = createPoser({
  base,
  clips: lancerClips,
  hand: HAND,
  bound: {},
  reel: { H: [-0.36, 0.6, -0.04], S: [-0.8, 0.45, -0.4], G: [0.32, 0.66, -0.06], torso: [-0.36, 0.22, 0.12], head: [-0.38, 0.2, 0.15], lean: [-0.05], legs: [0.35, -0.3, 0.2, 0.5], tail: [0.9, 0.4] },
  spent: { H: [-0.2, 0.44, 0.18], S: [-0.2, 0.92, 0.34], G: [0.1, 0.4, 0.18], torso: [0.55, 0.08, 0.05], head: [0.4, 0, 0.1], legs: [-0.9, 0.4, 1.05, 0.75], low: [0.11], tail: [-0.2, 0.1] },
  heft: 0.5,
  stride: 0.5,
  extra(rig, now, age, name) {
    // 飛節先定位，蹄子抬起來的時候往後收。
    const free = name === 'idle' || name === 'chase' || name === 'roam';
    stand(rig, ['leg', 'shin', 'hock'], now, free ? 0.3 : 0).forEach((turned, i) => {
      const s = 'LR'[i],
        up = free ? max(0, now.legs[i + 2] - 0.2) : 0;
      rig.bone['hock' + s].rotation.x = 0.9 * up - turned;
      rig.bone['hoof' + s].rotation.x = 0.6 * up;
    });
    const wave = name === 'stagger' ? 0.25 : 0.12;
    [0, 1, 2].forEach((k) => rig.bone['tail' + k].rotation.set(now.tail[0] * (k ? 0.42 : 0.5) + 0.05 * sin(age * 1.5 - k), now.tail[1] * 0.5 + wave * sin(age * 1.9 - k * 0.8), 0));
  },
});
export const poseLancer = (rig, state) => step(rig, state);
