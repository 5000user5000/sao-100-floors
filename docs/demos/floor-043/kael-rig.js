// 凱爾薩斯的骨架和動作。外置模型是一整塊，長柄骨鐮立在身旁：載入以後綁上骨頭，把鐮刀接到右手，翅膀分成內外兩節。
// 尺寸以身高（到角尖）為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { bind } from './puppet-rig.js';

const { PI, sin, max, min } = Math;
const plan = [
  { name: 'hips', parent: null, at: [0, 0.45, 0.04], caps: [[[-0.05, 0.47, 0.04], [0.05, 0.47, 0.04], 0.06], [[0.085, 0.47, 0.04], [0.105, 0.42, 0.04], 0.035], [[-0.085, 0.47, 0.04], [-0.105, 0.42, 0.04], 0.035]] },
  { name: 'torso', parent: 'hips', at: [0, 0.54, 0.035], caps: [[[0, 0.58, 0.04], [0, 0.69, 0.035], 0.085], [[0.07, 0.72, 0.03], [0.14, 0.75, 0.02], 0.04], [[-0.07, 0.72, 0.03], [-0.14, 0.75, 0.02], 0.04]] },
  { name: 'head', parent: 'torso', at: [0, 0.745, 0.04], caps: [[[0, 0.79, 0.06], [0, 0.88, 0.05], 0.055], [[0.06, 0.86, 0.03], [0.055, 0.99, 0.02], 0.045], [[-0.06, 0.86, 0.03], [-0.055, 0.99, 0.02], 0.045]] },
  ...both('arm', 'torso', [0.115, 0.7, 0.03], [[[0.125, 0.68, 0.03], [0.145, 0.57, 0.03], 0.042]]),
  ...both('fore', 'arm*', [0.148, 0.55, 0.03], [[[0.152, 0.535, 0.035], [0.19, 0.36, 0.055], 0.045]]),
  ...both('leg', 'hips', [0.06, 0.43, 0.04], [[[0.065, 0.4, 0.04], [0.085, 0.29, 0.05], 0.05]]),
  ...both('shin', 'leg*', [0.088, 0.26, 0.05], [[[0.09, 0.24, 0.05], [0.115, 0.03, 0.04], 0.055]]),
  // 翅膀：背上一節帶著膜，腕節以外的骨指另算一節。
  ...both('wing', 'torso', [0.045, 0.68, -0.045], [[[0.07, 0.71, -0.06], [0.2, 0.85, -0.08], 0.05], [[0.15, 0.7, -0.075], [0.24, 0.72, -0.085], 0.05]]),
  ...both('tip', 'wing*', [0.225, 0.85, -0.085], [[[0.27, 0.87, -0.09], [0.38, 0.93, -0.09], 0.035], [[0.36, 0.78, -0.1], [0.42, 0.45, -0.11], 0.1], [[0.5, 0.75, -0.1], [0.53, 0.55, -0.1], 0.05]]),
  { name: 'sword', parent: 'foreR', at: [-0.19, 0.38, 0.055], caps: [] },
];
const HAND = { L: [0.19, 0.38, 0.055], R: [-0.19, 0.38, 0.055] };
// 模型以總寬為一：身體中心偏左，骨鐮的長柄在 x 約 0.265。
const SIZE = 0.607,
  MID = -0.182,
  EDGE = 0.15,
  SHAFT = 0.265,
  GRIP = 0.25;
export const kaelBlade = { up: (0.55 - GRIP) / SIZE, out: 0.35 };
export const bindKael = (source) =>
  bind('kael', source, {
    plan,
    soft: 0.014,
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
          p.setXYZ(i, hx + (x - SHAFT) / SIZE, hy + (y - GRIP) / SIZE, hz + z / SIZE);
        } else {
          p.setXYZ(i, (x - MID) / SIZE, y / SIZE, z / SIZE);
          // 翅膀在背後，跟貼著身體的盔甲用前後分開。
          const X = Math.abs((x - MID) / SIZE);
          if (z / SIZE < -0.035 && X > 0.2 && y / SIZE > 0.35) own[i] = (X > 0.232 || y / SIZE > 0.88 || y / SIZE < 0.7 ? 'tip' : 'wing') + (x > MID ? 'L' : 'R');
        }
      }
      return own;
    },
  });

// ---- 姿勢 ----
// 鐮刃朝 +x。W 零是刃口朝左，負一朝下，二是朝右。wings 是翅膀的上揚、前後、外節收合。
const F = (n) => n / 60;
const base = { H: [-0.24, 0.42, 0.14], S: [-0.5, 0.8, 0.33], W: [0], G: [0.21, 0.47, 0.17], grip: [0], gap: [-0.2], torso: [0.16, 0.22, 0], head: [-0.1, -0.2, 0], hips: [0, 0, 0], low: [0.035], lean: [0], legs: [-0.38, 0.22, 0.42, 0.3], turn: [0], shake: [0], wings: [0.05, 0.35, 0.25] };
const glide = { H: [-0.22, 0.5, 0.02], S: [-0.35, -0.12, -0.92], G: [0.24, 0.5, -0.02], hips: [0.95, 0, 0], torso: [0.12, 0, 0], head: [-0.75, 0, 0], low: [-0.12], legs: [0.25, 0.4, 0.35, 0.3], wings: [0.35, -0.1, -0.15] };
const draw = { H: [0.02, 0.46, 0.2], S: [0.72, -0.12, -0.68], W: [-1.4], grip: [1], gap: [0.17], torso: [0.3, 0.85, 0], head: [-0.15, -0.75, 0], low: [0.1], legs: [-0.85, 0.55, 0.95, 0.5], wings: [0.1, 0.75, 0.6] },
  through = { H: [-0.33, 0.56, 0.16], S: [-0.93, 0.05, 0.36], W: [2], grip: [0], G: [0.28, 0.5, -0.15], torso: [0.42, -0.75, 0], head: [-0.2, 0.6, 0], low: [0.11], lean: [0.05], legs: [-1.05, 0.85, 0.8, 0.25], wings: [-0.1, 1, 0.8] },
  sheathed = { H: [-0.14, 0.5, 0.05], S: [-0.35, -0.55, -0.76], W: [-1], G: [0.05, 0.52, 0.2], torso: [0.1, -0.15, 0], head: [0.15, 0.1, 0], low: [0.02], legs: [-0.2, 0.2, 0.2, 0.15], wings: [0.1, 0.55, 0.5] };
// 左右交替的連斬。起手拉開，揮到底停一下。
const right = { H: [-0.3, 0.6, -0.02], S: [-0.86, 0.34, -0.38], W: [0], grip: [0], torso: [0.12, -0.75, 0], head: [-0.05, 0.6, 0], low: [0.05], legs: [-0.5, 0.45, 0.5, 0.25], wings: [0.25, 0.1, 0.1] },
  toLeft = { H: [0.06, 0.5, 0.33], S: [0.88, -0.12, 0.45], W: [0.1], grip: [0], torso: [0.26, 0.7, 0], head: [-0.1, -0.55, 0], low: [0.07], lean: [0.05], legs: [-0.7, 0.55, 0.55, 0.2], wings: [-0.05, 0.7, 0.4] },
  left = { H: [0.1, 0.62, 0.22], S: [0.84, 0.36, -0.4], W: [2], grip: [0], torso: [0.12, 0.8, 0], head: [-0.05, -0.6, 0], low: [0.05], legs: [0.4, -0.5, 0.25, 0.5], wings: [0.25, 0.1, 0.1] },
  toRight = { H: [-0.34, 0.5, 0.2], S: [-0.86, -0.1, 0.5], W: [1.9], grip: [0], torso: [0.26, -0.7, 0], head: [-0.1, 0.55, 0], low: [0.07], lean: [0.05], legs: [0.5, -0.7, 0.2, 0.55], wings: [-0.05, 0.7, 0.4] };
const reap = { H: [-0.18, 0.36, -0.02], S: [-0.35, -0.62, -0.7], W: [1], grip: [1], gap: [-0.2], torso: [0.42, -0.5, 0], head: [-0.2, 0.45, 0], low: [0.13], legs: [-0.9, 0.5, 1.05, 0.6], wings: [-0.15, 0.9, 0.7] },
  rising = { H: [-0.02, 0.86, 0.16], S: [0.15, 0.9, 0.4], W: [-1], grip: [1], gap: [-0.18], torso: [-0.3, 0.2, 0], head: [-0.25, 0, 0], low: [-0.02], legs: [-0.25, 0.35, 0.1, 0.2], wings: [0.45, -0.1, -0.1] },
  spent = { H: [-0.2, 0.36, 0.2], S: [-0.2, 0.86, 0.45], W: [0], grip: [0], G: [0.13, 0.33, 0.2], torso: [0.62, 0.1, 0.05], head: [0.4, 0, 0], low: [0.13], legs: [-1.1, 0.45, 1.15, 0.85], wings: [-0.45, 0.85, 0.9] };
const hover = { H: [-0.28, 0.62, 0.02], S: [-0.6, 0.72, -0.3], G: [0.3, 0.6, 0.02], hips: [0.1, 0, 0], torso: [-0.05, 0, 0], head: [0.2, 0, 0], low: [-0.02], legs: [0.1, 0.35, 0.35, 0.65], wings: [0.4, -0.2, -0.2] },
  aloft = { ...hover, H: [0, 0.94, -0.02], S: [0, 0.5, -0.86], W: [-1], grip: [1], torso: [-0.25, 0, 0], head: [0.35, 0, 0] },
  chop = { ...hover, H: [0, 0.42, 0.33], S: [0, -0.3, 0.95], W: [-1], grip: [1], torso: [0.55, 0, 0], head: [-0.1, 0, 0], wings: [-0.2, 0.5, 0.3] };
const spin = (o, turn) => ({ ...o, turn: [turn] });
const roar = { H: [-0.38, 0.62, 0.05], S: [-0.5, 0.84, 0.1], W: [0], G: [0.38, 0.62, 0.05], torso: [-0.3, 0, 0], head: [-0.35, 0, 0], low: [0], legs: [-0.15, 0.2, 0.15, 0.2], wings: [0.55, -0.25, -0.25] },
  dive = { H: [-0.02, 0.5, 0.25], S: [0, -0.9, 0.42], W: [-1], grip: [1], hips: [0.35, 0, 0], torso: [0.3, 0, 0], head: [-0.2, 0, 0], low: [-0.05], legs: [0.5, 0.65, 0.6, 0.5], wings: [0.75, 0.9, 0.75] },
  landed = { H: [-0.02, 0.36, 0.28], S: [0, -0.32, 0.95], W: [-1], grip: [1], torso: [0.6, 0, 0], head: [-0.15, 0, 0], low: [0.16], legs: [-1.2, 0.5, 1.3, 0.95], wings: [0.1, 0.5, 0.2] };
const flurry = Array.from({ length: 6 }, (_, k) => {
  const [a, b] = k % 2 ? [left, toRight] : [right, toLeft];
  return [[F(19 + 12 * k), a, smooth], [F(24 + 12 * k), b, heave]];
}).flat();
export const clips = {
  flash: [[-F(20), {}], [-F(2), { ...draw, shake: [0.5] }, smooth], [F(12), { ...draw, low: [0.13], torso: [0.36, 0.98, 0], shake: [0.9] }, smooth], [F(16), through, slam], [F(22), through], [F(32), sheathed, smooth], [F(34), { ...sheathed, H: [-0.13, 0.48, 0.03], shake: [1] }, slam], [F(46), sheathed], [F(78), {}, smooth]],
  flurry: [[0, {}], [F(6), { ...glide, hips: [0.6, 0, 0], low: [-0.05] }, smooth], [F(14), { ...glide, hips: [0.45, 0, 0], low: [-0.03] }], ...flurry, [F(91), left, smooth], [F(96), toRight, heave], [F(110), spin(reap, -2 * PI), smooth], [F(117), { ...spin(reap, -2 * PI), shake: [0.9] }], [F(122), spin(rising, -2 * PI), slam], [F(136), spin(rising, -2 * PI)], [F(150), spin({ ...spent, wings: [-0.2, 0.7, 0.6] }, -2 * PI), smooth], [F(168), { turn: [-2 * PI] }, smooth]],
  cinder: [[0, {}], [F(6), { ...landed, wings: [-0.4, 0.3, 0.1], grip: [0] }, smooth], [F(14), { ...hover, wings: [0.6, 0, -0.2] }, slam], [F(22), { ...right, legs: hover.legs, hips: hover.hips, wings: hover.wings }, smooth], [F(27), { ...toLeft, legs: hover.legs, wings: [0, 0.3, 0] }, slam], [F(30), aloft, smooth], [F(34), chop, slam], [F(46), hover, smooth], [F(54), dive, smooth], [F(60), dive], [F(63), { ...landed, shake: [0.8] }, slam], [F(80), landed], [F(96), {}, smooth]],
  zenith: [[0, {}], [F(16), { ...landed, grip: [0], wings: [0.3, -0.3, -0.3], shake: [1] }, smooth], [F(28), { ...landed, grip: [0], wings: [0.5, -0.4, -0.3], shake: [1.4] }], [F(34), { ...hover, wings: [-0.5, 0.2, 0] }, slam], [F(190), dive], [F(200), dive], [F(203), { ...landed, shake: [1.6] }, slam], [F(222), { ...landed, shake: [0.6] }], [F(240), spent, smooth], [F(282), spent], [F(300), {}, smooth]],
  rise: [[0, glide], [0.35, dive, smooth], [0.95, dive], [1, { ...landed, shake: [1.2] }, slam], [1.35, landed], [1.75, { ...roar, shake: [1.2] }, slam], [2.2, { ...roar, shake: [0.8] }], [2.6, {}, smooth]],
};
export const poseKael = createPoser({
  base,
  clips,
  hand: HAND,
  bound: glide,
  reel: { H: [-0.38, 0.55, -0.1], S: [-0.8, 0.35, -0.45], G: [0.36, 0.6, -0.1], torso: [-0.42, 0.25, 0.12], head: [-0.4, 0.2, 0], lean: [-0.08], legs: [0.4, -0.35, 0.3, 0.6], wings: [0.5, -0.2, 0.1] },
  spent,
  heft: 0.45,
  stride: 0.72,
  // 翅膀跟著呼吸微微開合，飛的時候大力拍動，走路時往後掠。
  extra(rig, now, age, name) {
    const fly = name === 'bound' || rig.flying,
      beat = fly ? 0.38 * sin(age * (name === 'bound' ? 3.1 : 9)) : 0.035 * sin(age * 1.7),
      [lift, sweep, fold] = now.wings;
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const w = rig.bone['wing' + s],
        f = rig.bone['tip' + s];
      w.rotation.set(0, k * sweep, k * (lift + beat), 'YZX');
      f.rotation.set(0, k * min(1.1, max(-0.4, fold * 0.7)), k * (beat * 0.55 - fold * 0.4), 'YZX');
    }
  },
});
