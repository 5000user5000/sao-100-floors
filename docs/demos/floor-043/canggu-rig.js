// 蒼骨的骨架和動作。外置模型是一整塊，大劍立在身旁：載入以後綁上骨頭，把劍接到右手。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { bind } from './puppet-rig.js';

const { PI } = Math;
const plan = [
  { name: 'hips', parent: null, at: [0, 0.37, 0], caps: [[[-0.06, 0.4, 0], [0.06, 0.4, 0], 0.07], [[0, 0.26, 0.06], [0, 0.36, 0.05], 0.04], [[0, 0.28, -0.07], [0, 0.36, -0.06], 0.04], [[0.1, 0.27, 0.01], [0.09, 0.37, 0.01], 0.045], [[-0.1, 0.27, 0.01], [-0.09, 0.37, 0.01], 0.045]] },
  { name: 'torso', parent: 'hips', at: [0, 0.45, -0.01], caps: [[[0, 0.5, 0], [0, 0.61, -0.01], 0.095], [[0.09, 0.66, -0.05], [0.21, 0.76, -0.06], 0.02], [[-0.09, 0.66, -0.05], [-0.21, 0.76, -0.06], 0.02]] },
  { name: 'head', parent: 'torso', at: [0, 0.65, 0.02], caps: [[[0, 0.68, 0.06], [0, 0.75, 0.04], 0.05], [[0.04, 0.78, 0.02], [0.17, 0.95, 0], 0.07], [[-0.04, 0.78, 0.02], [-0.17, 0.95, 0], 0.07]] },
  ...both('arm', 'torso', [0.142, 0.645, -0.025], [[[0.16, 0.65, -0.025], [0.2, 0.5, -0.025], 0.05]]),
  ...both('fore', 'arm*', [0.2, 0.475, -0.025], [[[0.205, 0.46, -0.02], [0.27, 0.22, 0], 0.045]]),
  ...both('leg', 'hips', [0.075, 0.35, -0.005], [[[0.08, 0.32, 0], [0.09, 0.24, 0], 0.045]]),
  ...both('shin', 'leg*', [0.1, 0.215, 0], [[[0.1, 0.19, 0], [0.12, 0.02, 0.01], 0.055]]),
  { name: 'sword', parent: 'foreR', at: [-0.262, 0.235, 0], caps: [] },
];
const HAND = { L: [0.262, 0.235, 0], R: [-0.262, 0.235, 0] };
// 模型以寬度為一，身體中心偏左，劍的握柄在 x 約 0.43。
const SIZE = 0.8655,
  MID = -0.2405,
  EDGE = 0.2,
  GRIP = 0.205;
// 劍身的長度，由握點到劍尖。
export const BLADE = (0.597 - GRIP) / SIZE;
export const bindCanggu = (source) =>
  bind('canggu', source, {
    plan,
    soft: 0.016,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      // 先量握柄的中心。
      let gx = 0,
        gz = 0,
        n = 0;
      for (let i = 0; i < p.count; i++)
        if (p.getX(i) > EDGE && p.getY(i) < 0.25) ((gx += p.getX(i)), (gz += p.getZ(i)), n++);
      ((gx /= n || 1), (gz /= n || 1));
      const [hx, hy, hz] = HAND.R;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > EDGE) {
          own[i] = 'sword';
          p.setXYZ(i, hx + (x - gx) / SIZE, hy + (y - GRIP) / SIZE, hz + (z - gz) / SIZE);
        } else p.setXYZ(i, (x - MID) / SIZE, y / SIZE, z / SIZE);
      }
      return own;
    },
  });

// ---- 姿勢 ----
// H 是右手的位置，S 是劍尖的方向，W 是劍身繞長軸轉多少（一是刃口朝上下，零是刃口朝左右）。
// grip 是左手握不握劍，不握時放在 G。其餘和 puppet-rig.js 相同。
const base = { H: [-0.27, 0.27, 0.05], S: [-0.22, -0.36, -0.9], W: [0.6], G: [0.3, 0.27, 0.07], grip: [0], torso: [0.12, 0.08, 0], head: [-0.05, -0.05, 0], hips: [0, 0, 0], low: [0.01], lean: [0], legs: [-0.12, 0.16, 0.14, 0.1], turn: [0], shake: [0] };
const knelt = { H: [0, 0.4, 0.235], S: [0, -1, 0.02], W: [0], grip: [1], torso: [0.42, 0, 0], head: [0.42, 0, 0], low: [0.095], lean: [-0.03], legs: [-0.95, 0.5, 0.95, 0.75] };
const F = (n) => n / 60;
// 關鍵姿勢的時間從出招起算，和 root-plan.js 的 beats 對齊。第三項是這一段的快慢。
const over = { H: [0.01, 0.86, 0.04], S: [0, 0.5, -0.86], W: [1], grip: [1], torso: [-0.24, 0.08, 0], head: [0.2, 0, 0], low: [0], legs: [-0.3, 0.3, 0.2, 0.15], lean: [-0.03] },
  apex = { ...over, H: [0.01, 0.9, 0], S: [0, 0.22, -0.97], torso: [-0.36, 0.08, 0], head: [0.3, 0, 0], lean: [-0.05] },
  buried = { H: [0, 0.27, 0.36], S: [0, -0.36, 0.93], W: [1], grip: [1], torso: [0.62, 0, 0], head: [-0.2, 0, 0], low: [0.07], legs: [-0.75, 0.55, 0.7, 0.3], lean: [0.1] };
const coil = { H: [-0.27, 0.32, -0.12], S: [-0.5, -0.2, -0.84], W: [0], grip: [0], G: [0.1, 0.42, 0.26], torso: [0.24, -0.85, 0], head: [0, 0.6, 0], low: [0.06], legs: [-0.5, 0.35, 0.6, 0.4], turn: [-0.55] },
  whirl = { H: [-0.36, 0.42, 0.12], S: [-0.98, -0.05, 0.16], W: [0], G: [0.36, 0.5, -0.05], torso: [0.16, 0.35, 0], head: [0, 0.2, 0], low: [0.05], legs: [-0.3, 0.35, 0.35, 0.25] };
const aim = { H: [-0.2, 0.46, -0.16], S: [0.06, 0.03, 1], W: [1], grip: [0], G: [0.16, 0.5, 0.3], torso: [0.12, -0.75, 0], head: [0, 0.65, 0], low: [0.06], legs: [-0.45, 0.4, 0.5, 0.45], lean: [-0.08] },
  thrust = { H: [-0.03, 0.47, 0.42], S: [0, -0.04, 1], W: [1], grip: [0], G: [0.3, 0.4, -0.16], torso: [0.4, 0.45, 0], head: [-0.25, -0.3, 0], low: [0.075], legs: [-0.95, 0.7, 0.75, 0.2], lean: [0.12] },
  hoist = { ...thrust, H: [-0.02, 0.6, 0.37], S: [0, 0.3, 0.95], grip: [1], torso: [0.05, 0.1, 0], head: [0, 0, 0], low: [0.03], legs: [-0.4, 0.35, 0.35, 0.2] };
const roar = { H: [-0.38, 0.6, 0.02], S: [-0.55, 0.82, 0.05], W: [0], G: [0.38, 0.6, 0.02], grip: [0], torso: [-0.34, 0, 0], head: [-0.5, 0, 0], low: [0.02], legs: [-0.2, 0.2, 0.2, 0.2] },
  plant = { ...knelt, torso: [0.3, 0, 0], head: [0.2, 0, 0], low: [0.05], legs: [-0.55, 0.4, 0.6, 0.4] },
  spent = { H: [-0.25, 0.27, 0.2], S: [-0.25, -0.62, 0.74], W: [0.5], grip: [0], G: [0.17, 0.27, 0.2], torso: [0.6, 0.1, 0.05], head: [0.45, 0, 0], low: [0.1], lean: [0], legs: [-1, 0.5, 1, 0.8] };
const clips = {
  cleave: [[0, {}], [F(30), over, smooth], [F(42), apex, smooth], [F(48), buried, heave], [F(73), buried], [F(104), { ...over, H: [-0.12, 0.45, 0.2], S: [-0.2, 0.3, 0.93], torso: [0.1, -0.1, 0] }, smooth], [F(130), {}, smooth]],
  maelstrom: [[0, {}], [F(28), coil, smooth], [F(41), { ...coil, turn: [-0.95], low: [0.08], torso: [0.28, -1, 0] }, smooth], [F(45), { ...whirl, turn: [0.6] }, heave], [F(58), { ...whirl, turn: [2 * PI + 0.35] }, slam], [F(72), { ...spent, turn: [2 * PI] }, smooth], [F(108), { ...spent, turn: [2 * PI] }], [F(140), { turn: [2 * PI] }, smooth]],
  impale: [[0, {}], [F(22), aim, smooth], [F(26), { ...aim, H: [-0.21, 0.46, -0.22], lean: [-0.12] }, smooth], [F(33), thrust, heave], [F(46), thrust], [F(60), { ...thrust, H: [-0.03, 0.34, 0.4], S: [0, -0.3, 0.95], torso: [0.72, 0.3, 0], low: [0.1] }, smooth], [F(98), { ...thrust, H: [-0.03, 0.33, 0.4], S: [0, -0.32, 0.95], torso: [0.74, 0.3, 0], low: [0.1] }], [F(115), {}, smooth]],
  seized: [[F(35), thrust], [F(46), { ...hoist, shake: [1] }, slam], [F(67), { ...hoist, H: [-0.02, 0.62, 0.35], shake: [1] }], [F(74), { ...over, H: [-0.02, 0.94, 0.16], S: [0, 0.93, 0.36] }, slam], [F(100), { ...over, H: [-0.02, 0.9, 0.1], S: [0, 0.98, -0.1] }], [F(150), {}, smooth]],
  sepulcher: [[0, {}], [F(24), { ...roar, shake: [1] }, slam], [F(42), { ...roar, shake: [1] }], [F(52), { ...plant, H: [0, 0.78, 0.2], S: [0, -1, 0.05], torso: [-0.2, 0, 0], head: [0, 0, 0], low: [-0.01] }, smooth], [F(58), plant, heave], [F(134), plant], [F(153), { ...plant, shake: [1.4], torso: [0.36, -0.3, 0] }, smooth], [F(157), { ...whirl, turn: [-0.3] }, smooth], [F(164), { ...whirl, turn: [2 * PI] }, slam], [F(176), { ...spent, turn: [2 * PI] }, smooth], [F(212), { ...spent, turn: [2 * PI] }], [F(240), { turn: [2 * PI] }, smooth]],
  rise: [[0, knelt], [0.7, { ...knelt, shake: [1] }], [1.35, { ...over, H: [-0.05, 0.6, 0.2], S: [0, 0.1, 1], torso: [0, 0, 0], head: [0, 0, 0] }, smooth], [1.7, { ...roar, shake: [1.3] }, slam], [2.35, { ...roar, shake: [1] }], [2.8, {}, smooth]],
};
export const poseCanggu = createPoser({
  base,
  clips,
  hand: HAND,
  bound: knelt,
  reel: { ...roar, H: [-0.4, 0.5, -0.05], S: [-0.8, 0.3, -0.5], torso: [-0.4, 0.2, 0.12], head: [-0.4, 0.2, 0], lean: [-0.08], legs: [0.35, -0.3, 0.2, 0.5] },
  spent,
});
export const moments = Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, v.map(([t]) => t)]));
