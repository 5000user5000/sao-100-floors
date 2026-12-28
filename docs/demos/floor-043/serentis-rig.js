// 塞壬提斯的骨架和動作。外置模型是一整塊，弦月戟立在身旁：載入以後綁上骨頭，把戟接到右手，魚尾分成四節。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { clamp, fan } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, max } = Math;
const F = (n) => n / 60,
  // 模型以總寬為一：身體中心偏左，戟桿在 x 約 0.417。
  SIZE = 0.6435,
  MID = -0.172,
  DEEP = 0.008,
  EDGE = 0.25,
  SHAFT = 0.417,
  GRIP = 0.2,
  at = (x, y, z) => [x / SIZE, y / SIZE, (z - DEEP) / SIZE],
  pt = ([x, y, z]) => at(x, y, z);
// 尾巴四節的關節高度。
const joints = [0.335, 0.25, 0.175, 0.105, 0.045],
  tails = ['tail0', 'tail1', 'tail2', 'tail3'];
const plan = [
  { name: 'hips', parent: null, at: at(0, 0.345, 0.012), caps: [[at(-0.03, 0.35, 0.012), at(0.03, 0.35, 0.012), 0.03]] },
  { name: 'torso', parent: 'hips', at: at(0, 0.385, 0.012), caps: [[at(0, 0.41, 0.012), at(0, 0.48, 0.008), 0.045]] },
  { name: 'head', parent: 'torso', at: at(0, 0.512, 0.004), caps: [[at(0, 0.55, 0.012), at(0, 0.6, 0.004), 0.045]] },
  ...both('arm', 'torso', at(0.074, 0.48, 0.002), [[at(0.078, 0.47, 0.002), at(0.088, 0.415, 0.002), 0.022]]),
  ...both('fore', 'arm*', at(0.091, 0.402, 0.004), [[at(0.095, 0.39, 0.006), at(0.13, 0.29, 0.014), 0.018]]),
  // 沒有腿。共用的姿勢計算會去擺，留兩對空的骨頭給它。
  ...both('leg', 'hips', at(0.03, 0.33, 0), []),
  ...both('shin', 'leg*', at(0.03, 0.2, 0), []),
  ...both('wing', 'torso', at(0.045, 0.458, -0.04), []),
  ...both('tip', 'wing*', at(0.17, 0.525, -0.055), []),
  ...tails.map((name, i) => ({ name, parent: i ? tails[i - 1] : 'hips', at: at(0, joints[i], 0.01), caps: [] })),
  { name: 'sword', parent: 'foreR', at: at(-0.128, 0.303, 0.012), caps: [] },
];
const HAND = { L: at(0.128, 0.303, 0.012), R: at(-0.128, 0.303, 0.012) };
export const bindSerentis = (source) =>
  bind('serentis', source, {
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
          p.setXYZ(i, hx + (x - SHAFT) / SIZE, hy + (y - GRIP) / SIZE, hz + (z + 0.0015) / SIZE);
          continue;
        }
        const u = x - MID,
          a = Math.abs(u),
          s = u > 0 ? 'L' : 'R';
        p.setXYZ(i, ...at(u, y, z));
        // 翅膀在背後，和手臂上的捲鰭用前後和高低分開。
        const pin = y > 0.48 && a < 0.125 && z > (a < 0.1 ? -0.042 : -0.0355);
        if ((z < -0.034 && !pin && y > 0.405 && a > 0.05) || (a > 0.118 && y > 0.46)) {
          const k = smooth((a - 0.14) / 0.06);
          own[i] = [['wing' + s, 1 - k], ['tip' + s, k]];
        } else if (a > 0.112 - (y - 0.28) * 0.35 && y > 0.262 && y < 0.375) own[i] = 'fore' + s;
        else if (a > 0.1 && y >= 0.375 && y < 0.445) own[i] = 'fore' + s;
        // 腰側的兩片鰭跟著腰。
        else if (a > 0.076 && y > 0.23 && y < 0.35) own[i] = 'hips';
        else if (y > 0.505 && a < (y < 0.535 ? 0.028 + (y - 0.505) * 0.7 : 0.055) && z > -0.04) own[i] = 'head';
        // 背後放射的金針跟著軀幹。
        else if (y > 0.49) own[i] = a > 0.062 && y < 0.5 && z > -0.02 ? null : 'torso';
        else if (y < 0.352 && a < 0.125) {
          // 魚尾照高度分給相鄰兩節，彎起來是一條弧。
          const v = joints.findIndex((h, n) => y >= (joints[n + 1] ?? -1)),
            k = clamp((y - joints[v]) / 0.022 + 0.5),
            up = v ? tails[v - 1] : 'hips';
          own[i] = v > 3 ? 'tail3' : [[up, smooth(k)], [tails[v], 1 - smooth(k)]];
        }
      }
      return own;
    },
  });

// ---- 姿勢 ----
// 戟的外刃朝 -x。wings 是翅膀的上揚、後掠、外節收合。tail 是尾巴往後勾多少、左右甩多少。
const base = { H: [-0.23, 0.52, 0.15], S: [-0.3, 0.88, 0.36], W: [2], G: [0.22, 0.52, 0.1], grip: [0], gap: [-0.16], torso: [0.05, 0.22, 0], head: [0, -0.2, 0], hips: [0.06, 0, 0], low: [-0.03], lean: [0], legs: [0, 0, 0, 0], turn: [0], shake: [0], wings: [0.05, 0.25, 0.1], tail: [0.12, 0] };
const skim = { H: [-0.27, 0.5, -0.06], S: [-0.72, 0.1, -0.68], W: [2], hips: [0.72, 0, 0], torso: [0.05, -0.45, 0], head: [-0.6, 0.35, 0], low: [0.04], wings: [0.1, 0.95, 0.6], tail: [0.32, 0.3] };
const right = { H: [-0.28, 0.62, -0.04], S: [-0.8, 0.42, -0.42], W: [2], torso: [0.08, -0.85, 0], head: [-0.05, 0.7, 0], hips: [0.2, -0.2, 0], wings: [0.3, 0.2, 0.1], tail: [0.2, -0.5] },
  toLeft = { H: [0.06, 0.53, 0.29], S: [0.9, -0.12, 0.42], W: [2.1], torso: [0.24, 0.72, 0], head: [-0.08, -0.6, 0], hips: [0.26, 0.2, 0], wings: [-0.05, 0.7, 0.4], tail: [0.25, 0.6] },
  left = { H: [0.1, 0.63, 0.2], S: [0.82, 0.4, -0.4], W: [0], torso: [0.1, 0.85, 0], head: [-0.05, -0.65, 0], hips: [0.16, 0.2, 0], wings: [0.3, 0.2, 0.1], tail: [0.2, 0.5] },
  toRight = { H: [-0.31, 0.52, 0.17], S: [-0.88, -0.08, 0.46], W: [0], torso: [0.26, -0.7, 0], head: [-0.1, 0.55, 0], hips: [0.24, -0.2, 0], wings: [-0.05, 0.7, 0.4], tail: [0.25, -0.6] },
  hop = { H: [-0.26, 0.6, 0.08], S: [-0.3, 0.7, 0.65], hips: [-0.28, 0, 0], torso: [0.12, 0.2, 0], low: [-0.09], wings: [0.5, -0.1, -0.1], tail: [-0.3, 0] };
const aim = { H: [-0.15, 0.6, -0.02], S: [0.06, 0.02, 1], W: [1], grip: [1], gap: [0.2], torso: [0.1, -0.6, 0], head: [-0.05, 0.55, 0], hips: [0.1, 0, 0], wings: [0.2, 0.5, 0.3], tail: [0.2, 0] },
  coiled = { ...aim, H: [-0.17, 0.58, -0.13], torso: [0.05, -0.95, 0], head: [-0.05, 0.85, 0], hips: [-0.06, 0, 0], low: [0.03], wings: [0.45, 0.1, 0], tail: [-0.15, 0.3] },
  lance = { H: [-0.02, 0.56, 0.32], S: [0.02, -0.03, 1], W: [1], grip: [1], gap: [-0.18], torso: [0.3, 0.55, 0], head: [-0.35, -0.45, 0], hips: [0.55, 0, 0], low: [0.02], wings: [0.05, 1.05, 0.7], tail: [0.28, 0] },
  yank = { H: [-0.17, 0.56, -0.12], S: [0.12, 0.16, 0.98], W: [1], grip: [1], gap: [0.2], torso: [-0.22, -0.8, 0], head: [0.1, 0.7, 0], hips: [-0.2, 0, 0], wings: [0.4, 0.3, 0.1], tail: [-0.3, -0.4] };
const wound = { ...right, H: [-0.27, 0.68, -0.1], S: [-0.66, 0.6, -0.45], torso: [-0.05, -1.1, 0], head: [0, 0.9, 0], hips: [0, -0.35, 0], wings: [0.4, 0.1, 0] },
  cast = { ...toLeft, H: [0.02, 0.62, 0.29], torso: [0.32, 0.8, 0], G: [0.26, 0.55, -0.1] },
  caught = { H: [-0.1, 0.9, 0.08], S: [0, 0.98, -0.2], W: [1], G: [0.2, 0.6, 0.12], torso: [-0.2, -0.2, 0], head: [-0.3, 0.1, 0], hips: [-0.1, 0, 0], low: [-0.08], wings: [0.55, -0.1, -0.1], tail: [0.05, 0] },
  staked = { H: [-0.06, 0.46, 0.27], S: [0, -0.35, 0.94], W: [1], grip: [1], gap: [-0.16], torso: [0.42, 0, 0], head: [-0.2, 0, 0], hips: [0.3, 0, 0], low: [0.08], wings: [-0.1, 0.6, 0.4], tail: [0.3, 0] };
const crouch = { H: [-0.24, 0.42, 0.12], S: [-0.5, 0.7, 0.4], torso: [0.4, 0, 0], head: [0.1, 0, 0], hips: [0.2, 0, 0], low: [0.12], wings: [-0.35, 0.2, 0.1], tail: [0.6, 0] },
  aloft = { H: [-0.3, 0.78, 0.06], S: [-0.35, 0.9, 0.1], G: [0.3, 0.78, 0.06], torso: [-0.16, 0, 0], head: [0.35, 0, 0], low: [-0.05], wings: [0.55, -0.15, -0.2], tail: [0.2, 0] },
  raised = { H: [-0.03, 0.96, -0.02], S: [0, 0.55, -0.83], W: [1], grip: [1], torso: [-0.28, 0, 0], head: [0.45, 0, 0], low: [-0.05], wings: [0.7, 0, 0], tail: [0.5, 0] },
  dive = { H: [-0.03, 0.52, 0.27], S: [0, -0.92, 0.38], W: [1], grip: [1], gap: [-0.15], hips: [0.3, 0, 0], torso: [0.32, 0, 0], head: [-0.2, 0, 0], wings: [0.8, 0.9, 0.7], tail: [-0.2, 0] },
  landed = { H: [-0.03, 0.42, 0.28], S: [0, -0.4, 0.92], W: [1], grip: [1], gap: [-0.15], hips: [0.3, 0, 0], torso: [0.5, 0, 0], head: [-0.1, 0, 0], low: [0.13], wings: [0.2, 0.4, 0.2], tail: [0.6, 0] },
  reap = { H: [-0.2, 0.44, -0.02], S: [-0.3, -0.6, -0.74], W: [1], grip: [1], gap: [-0.16], torso: [0.32, -0.6, 0], head: [-0.15, 0.5, 0], hips: [0.2, 0, 0], low: [0.08], wings: [-0.1, 0.9, 0.7], tail: [0.4, 0.4] },
  rising = { H: [-0.02, 0.9, 0.12], S: [0.12, 0.9, 0.42], W: [1], grip: [1], gap: [-0.16], torso: [-0.3, 0.2, 0], head: [-0.2, 0, 0], hips: [-0.15, 0, 0], low: [-0.12], wings: [0.55, -0.1, -0.1], tail: [-0.35, 0] },
  spent = { H: [-0.18, 0.46, 0.2], S: [-0.12, 0.9, 0.4], W: [2], G: [0.12, 0.4, 0.2], torso: [0.55, 0.1, 0.05], head: [0.35, 0, 0], hips: [0.16, 0, 0], low: [0.12], wings: [-0.45, 0.75, 0.8], tail: [0.75, 0.2] },
  furled = { H: [-0.14, 0.56, 0.18], S: [-0.05, 0.99, 0.05], G: [0.14, 0.56, 0.18], torso: [0.35, 0, 0], head: [0.5, 0, 0], low: [0], wings: [-0.3, 1.05, 1], tail: [0.5, 0] },
  salute = { H: [-0.26, 0.7, 0.14], S: [-0.12, 0.98, 0.12], G: [0.32, 0.66, 0.05], torso: [-0.12, 0, 0], head: [-0.08, 0, 0], low: [-0.08], wings: [0.6, -0.2, -0.2], tail: [0.1, 0] };
export const serentisClips = {
  crescent: [[-F(20), {}], [-F(12), skim, smooth], [F(4), { ...skim, tail: [0.32, -0.3] }], [F(11), { ...right, shake: [0.5] }, smooth], [F(16), toLeft, slam], [F(20), toLeft], [F(24), left, smooth], [F(28), toRight, slam], [F(32), toRight], [F(38), hop, slam], [F(45), hop], [F(58), {}, smooth]],
  riptide: [[-F(12), {}], [F(1), aim, smooth], [F(9), { ...hop, ...aim, low: [-0.08], hips: [-0.25, 0, 0] }, smooth], [F(17), coiled, smooth], [F(22), { ...coiled, shake: [1.1] }], [F(25), lance, slam], [F(36), lance], [F(41), { ...lance, shake: [1] }], [F(44), yank, slam], [F(56), yank], [F(84), {}, smooth]],
  maelstrom: [[-F(8), {}], [F(12), wound, smooth], [F(24), { ...wound, shake: [0.8] }], [F(28), cast, slam], [F(35), { ...cast, wings: [-0.3, 0.8, 0.9] }], [F(60), caught], [F(66), { ...caught, shake: [0.8] }], [F(67), staked, slam], [F(80), staked], [F(96), {}, smooth]],
  moonfall: [[0, {}], [F(4), crouch, smooth], [F(10), aloft, slam], [F(34), aloft], [F(44), raised, smooth], [F(48), { ...raised, shake: [1] }], [F(50), dive, slam], [F(53), dive], [F(56), { ...landed, shake: [1.6] }, slam], [F(62), landed], [F(69), { ...reap, shake: [0.6] }, smooth], [F(74), rising, slam], [F(85), rising], [F(98), spent, smooth], [F(136), spent], [F(146), {}, smooth]],
  rise: [[0, furled], [1.5, furled], [2.1, { ...salute, shake: [0.6] }, slam], [2.8, salute], [3.4, { H: [-0.26, 0.6, 0.16], S: [-0.1, 0.99, 0.1] }, smooth], [3.7, { H: [-0.26, 0.48, 0.16], S: [-0.1, 0.99, 0.1], shake: [0.8] }, slam], [4.4, {}, smooth]],
};
const step = createPoser({
  base,
  clips: serentisClips,
  hand: HAND,
  bound: furled,
  reel: { H: [-0.36, 0.58, -0.08], S: [-0.8, 0.35, -0.45], G: [0.32, 0.64, -0.08], hips: [-0.25, 0.1, 0], torso: [-0.38, 0.25, 0.14], head: [-0.4, 0.2, 0], lean: [-0.06], wings: [0.5, -0.2, 0.1], tail: [-0.4, 0.5] },
  spent,
  heft: 0,
  stride: 0,
  // 滑行時整個人往前傾，尾巴一節比一節晚地擺。
  extra(rig, now, age, name) {
    const { go = 0 } = rig,
      calm = name === 'attack' || name === 'stagger' ? 0.4 : 1;
    rig.bone.hips.rotation.x += 0.34 * go;
    rig.bone.head.rotation.x -= 0.24 * go;
    rig.bone.hips.position.y += 0.012 * sin(age * 1.6);
    fan(rig, now.wings, rig.flying ? 0.34 * sin(age * 8.5) : 0.05 * sin(age * 1.5) + 0.04 * go * sin(age * 3));
    const [curl, sway] = now.tail,
      fast = 1.7 + 2.6 * go;
    tails.forEach((k, i) => {
      const wave = sin(age * fast - i * 0.85) * (0.05 + 0.05 * i) * calm;
      rig.bone[k].rotation.set(curl * (0.35 + 0.22 * i) * (i ? 1 : 0.6) + 0.5 * wave + 0.06 * go, 0.12 * sin(age * fast - i * 0.6) * calm, sway * (0.2 + 0.12 * i) + wave, 'YXZ');
    });
  },
});
export function poseSerentis(rig, state) {
  rig.go = (rig.go ?? 0) + (clamp((state.pace ?? 0) / 4) - (rig.go ?? 0)) * 0.12;
  step(rig, state);
  // 戟飛出去的那段時間手上是空的。
  const away = state.name === 'attack' && state.clip === 'maelstrom' && state.t > F(27) && state.t < F(66);
  rig.bone.sword.scale.setScalar(away ? 1e-4 : 1);
  rig.bare = away;
}
