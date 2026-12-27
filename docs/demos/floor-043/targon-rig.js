// 塔爾貢的骨架和動作。山一樣的身子，兩條短腿，碎骨斷岳斧立在身旁：載入以後綁上骨頭，把斧接到右手。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { stand } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const F = (n) => n / 60,
  SIZE = 0.6613,
  MID = -0.23,
  EDGE = 0.09,
  SHAFT = 0.32,
  GRIP = 0.2,
  at = (x, y, z) => [x / SIZE, y / SIZE, z / SIZE];
const HAND = { L: at(0.225, 0.22, 0.04), R: at(-0.225, 0.22, 0.04) };
const plan = [
  { name: 'hips', parent: null, at: at(0, 0.28, 0), caps: [[at(-0.05, 0.26, 0), at(0.05, 0.26, 0), 0.1], [at(0, 0.2, 0.05), at(0, 0.25, 0.05), 0.05]] },
  { name: 'torso', parent: 'hips', at: at(0, 0.32, 0), caps: [[at(0, 0.37, 0), at(0, 0.48, 0), 0.17], [at(-0.12, 0.55, -0.04), at(0.12, 0.55, -0.04), 0.08], [at(-0.08, 0.58, -0.08), at(0.08, 0.58, -0.08), 0.07]] },
  { name: 'head', parent: 'torso', at: at(0, 0.54, 0.04), caps: [[at(0, 0.57, 0.08), at(0, 0.53, 0.1), 0.07], [at(0.02, 0.61, 0.05), at(0.06, 0.65, 0.05), 0.045], [at(-0.02, 0.61, 0.05), at(-0.06, 0.65, 0.05), 0.045]] },
  ...both('arm', 'torso', at(0.15, 0.5, 0), [[at(0.165, 0.49, 0), at(0.198, 0.38, 0), 0.075]]),
  ...both('fore', 'arm*', at(0.2, 0.36, 0), [[at(0.203, 0.34, 0.005), at(0.228, 0.2, 0.045), 0.07]]),
  ...both('leg', 'hips', at(0.075, 0.27, 0), [[at(0.08, 0.24, -0.01), at(0.098, 0.18, -0.025), 0.06]]),
  ...both('shin', 'leg*', at(0.1, 0.165, -0.03), [[at(0.1, 0.15, -0.03), at(0.105, 0.09, -0.05), 0.055]]),
  ...both('foot', 'shin*', at(0.105, 0.07, -0.06), [[at(0.105, 0.045, -0.05), at(0.105, 0.02, 0.05), 0.055]]),
  { name: 'sword', parent: 'foreR', at: HAND.R, caps: [] },
];
export const bindTargon = (source) =>
  bind('targon', source, {
    plan,
    soft: 0.014,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      let gz = 0,
        k = 0;
      for (let i = 0; i < p.count; i++) if (p.getX(i) > EDGE && p.getY(i) > 0.1 && p.getY(i) < 0.27) ((gz += p.getZ(i)), k++);
      gz /= k || 1;
      const [hx, hy, hz] = HAND.R;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > EDGE) {
          own[i] = 'sword';
          p.setXYZ(i, hx + (x - SHAFT) / SIZE, hy + (y - GRIP) / SIZE, hz + (z - gz) / SIZE);
        } else p.setXYZ(i, ...at(x - MID, y, z));
      }
      return own;
    },
  });

// ---- 姿勢 ----
// S 是斧頭那一端指的方向。W 是斧刃朝哪裡：向前劈時一朝下，橫掃時二朝左、零朝右。
const base = { H: [-0.36, 0.4, 0.14], S: [-0.3, 0.86, 0.42], W: [1], G: [0.36, 0.36, 0.12], grip: [0], gap: [0.2], torso: [0.16, 0.1, 0], head: [-0.06, -0.08, 0], hips: [0, 0, 0], low: [0.02], lean: [0], legs: [-0.16, 0.18, 0.2, 0.12], turn: [0], shake: [0] };
// 三條鏈子綁著，跪在斷層上。
const knelt = { H: [-0.02, 0.64, 0.34], S: [0, -1, 0.03], W: [0], grip: [1], gap: [-0.12], torso: [0.6, 0, 0], head: [0.5, 0, 0], low: [0.2], lean: [-0.04], legs: [-0.75, 0.5, 1.3, 1.25] };
const over = { H: [-0.1, 0.98, 0.06], S: [0, 0.42, -0.9], W: [1], grip: [1], gap: [-0.16], torso: [-0.26, 0.06, 0], head: [0.2, 0, 0], low: [-0.01], lean: [-0.03], legs: [-0.35, 0.3, 0.25, 0.2] },
  apex = { ...over, H: [-0.1, 1.03, 0.02], S: [0, 0.1, -0.99], torso: [-0.4, 0.06, 0], head: [0.32, 0, 0], lean: [-0.06] },
  buried = { H: [-0.05, 0.36, 0.42], S: [0.02, -0.22, 0.97], W: [1], grip: [1], gap: [-0.16], torso: [0.68, 0.02, 0], head: [-0.24, 0, 0], low: [0.1], lean: [0.12], legs: [-0.95, 0.6, 0.95, 0.35] };
const trail = { H: [-0.4, 0.36, -0.08], S: [-0.32, -0.42, -0.85], W: [3], grip: [0], G: [0.24, 0.5, 0.3], torso: [0.42, -0.55, -0.08], head: [-0.24, 0.45, 0], low: [0.06], lean: [0.05], legs: [-0.5, 0.45, 0.5, 0.35] },
  heaved = { H: [-0.42, 0.5, 0.02], S: [-0.94, 0.06, -0.32], W: [2], grip: [0], G: [0.2, 0.55, 0.32], torso: [0.24, -1.05, 0], head: [0, 0.8, 0], low: [0.07], legs: [-0.55, 0.45, 0.6, 0.4] },
  reaped = { H: [0.14, 0.42, 0.4], S: [0.95, -0.02, 0.3], W: [2], grip: [1], gap: [-0.14], torso: [0.36, 0.95, 0], head: [-0.1, -0.7, 0], low: [0.09], lean: [0.08], legs: [-0.85, 0.6, 0.7, 0.2] };
const lofted = { H: [-0.22, 0.92, 0.2], S: [0, 1, 0.04], W: [1], grip: [1], gap: [-0.16], torso: [-0.22, 0, 0], head: [0.24, 0, 0], low: [-0.02], legs: [-0.65, 0.2, 0.7, 0.15] },
  pinned = { H: [-0.2, 0.36, 0.3], S: [0, 0.99, 0.12], W: [1], grip: [1], gap: [0.2], torso: [0.5, 0, 0], head: [-0.1, 0, 0], low: [0.09], lean: [0.02], legs: [-0.7, 0.5, 1.15, 0.8] };
const bellow = { H: [-0.46, 0.66, 0.06], S: [-0.5, 0.86, 0.1], W: [1], G: [0.46, 0.62, 0.06], grip: [0], torso: [-0.32, 0, 0], head: [-0.5, 0, 0], low: [0.02], legs: [-0.3, 0.3, 0.3, 0.3] },
  cast = { H: [-0.18, 0.56, 0.44], S: [0.12, 0.04, 0.99], W: [-1], grip: [1], gap: [-0.2], torso: [0.5, 0.28, 0], head: [-0.3, -0.2, 0], low: [0.08], lean: [0.12], legs: [-0.95, 0.65, 0.75, 0.2] },
  haul = { H: [-0.3, 0.52, -0.02], S: [0.1, 0.2, 0.97], W: [-1], grip: [1], gap: [-0.16], torso: [-0.18, -0.5, 0], head: [0.05, 0.42, 0], low: [0.1], lean: [-0.1], legs: [-0.6, 0.5, 0.9, 0.7] },
  squat = { ...over, H: [-0.2, 0.6, -0.02], S: [-0.1, 0.5, -0.86], torso: [0.42, 0, 0], head: [-0.2, 0, 0], low: [0.16], legs: [-1.1, 0.7, 1.4, 1.1] },
  air = { ...apex, legs: [-0.9, 0.35, 1.2, 1], torso: [-0.48, 0, 0], head: [0.55, 0, 0] },
  spent = { H: [-0.14, 0.4, 0.34], S: [-0.05, -0.75, 0.66], W: [1], grip: [1], gap: [-0.14], torso: [0.78, 0.05, 0.05], head: [0.45, 0, 0.08], low: [0.18], lean: [0], legs: [-0.75, 0.5, 1.3, 1.1] };
export const targonClips = {
  cleave: [[0, {}], [F(32), over, smooth], [F(54), { ...apex, shake: [0.5] }, smooth], [F(58), apex], [F(65), { ...buried, shake: [1.4] }, heave], [F(96), buried], [F(122), { ...buried, torso: [0.56, 0, 0], shake: [0.4] }], [F(156), {}, smooth]],
  drag: [[0, {}], [F(16), trail, smooth], [F(62), { ...trail, shake: [0.5] }], [F(74), heaved, smooth], [F(78), { ...heaved, torso: [0.24, -1.15, 0] }], [F(84), { ...reaped, shake: [1] }, slam], [F(112), reaped], [F(140), { ...reaped, torso: [0.5, 0.7, 0], low: [0.1], shake: [0.3] }, smooth], [F(168), {}, smooth]],
  butt: [[0, {}], [F(22), lofted, smooth], [F(38), { ...lofted, H: [-0.22, 0.96, 0.16], shake: [0.9] }], [F(43), { ...pinned, shake: [1.6] }, heave], [F(70), pinned], [F(84), { ...pinned, shake: [0.3] }], [F(108), {}, smooth]],
  tomb: [[0, {}], [F(16), bellow, slam], [F(52), { ...bellow, shake: [1.2] }], [F(64), { ...haul, H: [-0.34, 0.6, -0.12], torso: [-0.05, -0.7, 0] }, smooth], [F(72), cast, slam], [F(78), cast], [F(94), { ...haul, shake: [0.8] }, smooth], [F(100), squat, slam], [F(108), over, slam], [F(120), air, smooth], [F(140), air], [F(149), { ...buried, low: [0.15], shake: [2] }, heave], [F(168), buried], [F(180), { ...spent, shake: [0.5] }, smooth], [F(234), { ...spent, shake: [0.25] }], [F(270), {}, smooth]],
  rise: [[0, knelt], [0.9, { ...knelt, shake: [1.2] }], [2, { ...pinned, H: [-0.06, 0.52, 0.34], S: [0, -1, 0.05], W: [0], gap: [-0.12], shake: [0.6] }, smooth], [2.9, { ...over, H: [-0.2, 0.6, 0.24], S: [-0.2, 0.7, 0.68], torso: [0.05, 0, 0], head: [0, 0, 0] }, smooth], [3.3, { ...bellow, shake: [1.6] }, slam], [4.1, { ...bellow, shake: [1.2] }], [4.6, {}, smooth]],
};
const step = createPoser({
  base,
  clips: targonClips,
  hand: HAND,
  bound: knelt,
  reel: { ...bellow, H: [-0.46, 0.56, -0.02], S: [-0.8, 0.4, -0.4], torso: [-0.36, 0.2, 0.12], head: [-0.36, 0.2, 0.1], lean: [-0.07], legs: [0.3, -0.25, 0.25, 0.5] },
  spent,
  heft: 1.5,
  stride: 0.5,
  extra(rig, now, age, name) {
    // 腳掌貼著地。騰空的時候兩腿自己收著。
    if (rig.flying) return ['L', 'R'].forEach((s) => (rig.bone['foot' + s].rotation.x = 0.3));
    const free = name === 'idle' || name === 'chase' || name === 'roam';
    stand(rig, ['leg', 'shin', 'foot'], now, free ? 0.28 : 0).forEach((turned, i) => (rig.bone['foot' + 'LR'[i]].rotation.x = (free ? 0.7 * Math.max(0, now.legs[i + 2] - 0.2) : 0) - turned));
  },
});
export const poseTargon = (rig, state) => step(rig, state);
