// 鎏金蜂蠍督軍的骨架和動作：兩把細劍、四片翅膀、背上兩瓶藥，還有一條九節的蠍尾。
// 尺寸以身高為一，面向 +z，左手在 +x。尾巴在模型裡盤在左後方，姿勢用每一節的方向來寫。
import { T } from './kit.js';
import { both, heave, slam, smooth } from './blade-rig.js';
import { along, clamp, keyed, mix, settle, string } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, abs, max } = Math;
const X = new T.Vector3(1, 0, 0),
  level = new T.Quaternion();
const F = (n) => n / 60,
  MID = 0.17,
  at = (x, y, z) => [x, y, z - MID];
const TIP = [0.36, 0.11, 0.3],
  SHOULDER = [0.105, 0.7, 0.165],
  ELBOW = [0.135, 0.592, 0.165];
const bend = [[0.01, 0.53, 0.13], [0.105, 0.435, -0.125], [0.195, 0.492, -0.205], [0.235, 0.567, -0.262], [0.238, 0.66, -0.27], [0.235, 0.757, -0.265], [0.215, 0.848, -0.242], [0.178, 0.915, -0.208], [0.125, 0.965, -0.172], [-0.005, 0.977, -0.1]];
const tails = bend.slice(0, -1).map((_, i) => 'tail' + i);
const plan = [
  { name: 'hips', parent: null, at: at(0, 0.53, 0.19), caps: [[at(-0.03, 0.51, 0.19), at(0.03, 0.51, 0.19), 0.035]] },
  { name: 'torso', parent: 'hips', at: at(0, 0.575, 0.19), caps: [[at(0, 0.6, 0.19), at(0, 0.72, 0.18), 0.06]] },
  { name: 'head', parent: 'torso', at: at(0, 0.768, 0.175), caps: [[at(0, 0.8, 0.18), at(0, 0.87, 0.16), 0.05]] },
  ...both('arm', 'torso', at(...SHOULDER), [[at(0.108, 0.7, 0.165), at(0.128, 0.62, 0.165), 0.03]]),
  ...both('fore', 'arm*', at(...ELBOW), [[at(0.137, 0.585, 0.165), at(0.205, 0.43, 0.21), 0.022], [at(0.205, 0.43, 0.21), at(...TIP), 0.02]]),
  ...both('leg', 'hips', at(0.055, 0.505, 0.19), [[at(0.06, 0.49, 0.19), at(0.068, 0.32, 0.19), 0.035]]),
  ...both('shin', 'leg*', at(0.068, 0.297, 0.19), [[at(0.068, 0.28, 0.185), at(0.085, 0.03, 0.15), 0.035]]),
  ...both('vial', 'torso', at(0.072, 0.6, 0.09), []),
  ...both('wing', 'torso', at(0.105, 0.725, 0.075), []),
  ...both('low', 'torso', at(0.105, 0.68, 0.075), []),
  ...tails.map((name, i) => ({ name, parent: i ? 'tail' + (i - 1) : 'hips', at: at(...bend[i]), caps: [[at(...bend[i]), at(...bend[i + 1]), i ? 0.03 : 0.06]] })),
];
function owner(x, y, z) {
  const a = abs(x),
    side = x > 0 ? 'L' : 'R';
  if (z < -0.06) return null;
  if (y > 0.86) return 'head';
  if (y > 0.38 && y < 0.572 && z < 0.128 && a < 0.12) return 'tail0';
  if (z < 0.142 && z > 0.035 && y > 0.545 && y < 0.845 && a > 0.018 && a < 0.112) return 'vial' + side;
  if (z < 0.085 && a > 0.1 && y > 0.62) return (y > 0.7 ? 'wing' : 'low') + side;
  if (y > 0.775 && a < 0.06) return 'head';
  // 面具的長喙垂到胸前。
  if (z > 0.225 && a < 0.022 && y > 0.66) return 'head';
  return null;
}
export const bindHornet = (source) =>
  bind('hornet', source, {
    plan,
    soft: (a, b) => (a.startsWith('tail') && b.startsWith('tail') ? 0.012 : 0.006),
    prep(geo) {
      const p = geo.attributes.position,
        own = [];
      for (let i = 0; i < p.count; i++) {
        const v = [p.getX(i), p.getY(i), p.getZ(i)];
        // 尾巴上的頂點只在尾巴裡挑，不會被旁邊的手拉走。
        own.push(owner(...v) ?? (v[2] < -0.06 ? nearest(v) : null));
        p.setXYZ(i, ...at(...v));
      }
      return own;
    },
  });
// 離哪兩節最近，依距離分擔。
function nearest([x, y, z]) {
  const d = tails.map((name, i) => {
    const [a, b] = [bend[i], bend[i + 1]],
      v = b.map((n, k) => n - a[k]),
      w = [x - a[0], y - a[1], z - a[2]],
      len = v[0] ** 2 + v[1] ** 2 + v[2] ** 2,
      k = clamp((w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / len);
    return [name, Math.hypot(w[0] - v[0] * k, w[1] - v[1] * k, w[2] - v[2] * k)];
  });
  const [one, two] = d.sort((p, q) => p[1] - q[1]),
    share = 1 / (1 + Math.exp((one[1] - two[1]) / 0.006));
  return [[one[0], share], [two[0], 1 - share]];
}

// ---- 姿勢 ----
// L、R 是上臂和劍尖的方向。tail 是九節尾巴的方向。wings 是上翅上揚、往後掠、拍動的幅度。
const REST = along([SHOULDER, ELBOW, TIP]),
  COIL = along(bend);
const flip = ([a, b, c, d, e, f]) => [-a, b, c, -d, e, f];
const pair = (v) => ({ L: v, R: flip(v) });
const flow = (points) => {
  // 依每節的長度，把幾個折點拉成九節。
  const out = [];
  points.forEach((d, i) => (out[Math.round((i * 8) / (points.length - 1))] = d));
  for (let i = 0; i < 9; i++)
    if (!out[i]) {
      let a = i,
        b = i;
      while (!out[a]) a--;
      while (!out[b] || b === i) b++;
      out[i] = mix(out[a], out[b], (i - a) / (b - a));
    }
  return out.flat();
};
const TAIL = {
  coil: COIL,
  // 高高翹在背後，尾鉤朝前。
  over: flow([[0, 0.05, -1], [0.05, 0.75, -0.7], [0, 1, 0.05], [0, 0.6, 0.8], [0, -0.25, 1]]),
  back: flow([[0, -0.1, -1], [0, 0.4, -0.95], [0, 1, -0.3], [0, 0.9, 0.3], [0, 0.35, 1]]),
  // 整條甩過頭頂，尾鉤紮在正前方。
  stab: flow([[0, 1, -0.05], [0, 0.6, 0.8], [0, 0.02, 1], [0, -0.55, 0.85], [0, -0.95, 0.4]]),
  trail: flow([[0, 0, -1], [0.1, 0.15, -1], [0, 0.25, -1], [-0.1, 0.2, -1], [0, 0.45, -0.8]]),
  limp: flow([[0, -0.45, -0.9], [0.3, -0.35, -0.9], [0.7, 0.05, -0.6], [0.8, 0.1, 0.2], [0.3, 0.2, 0.8]]),
};
const base = { ...pair([0.55, -0.82, 0.12, 0.22, -0.5, 0.84]), torso: [0.04, 0, 0], head: [0, 0, 0], hips: [0, 0, 0], legs: [-0.12, 0.1, 0.16, 0.12], low: [0.01], lean: [0], lift: [0], turn: [0], shake: [0], wings: [0, 0, 0], tail: COIL };
const duelist = { L: [0.5, -0.45, 0.74, 0.1, 0.12, 0.98], R: [-0.75, -0.2, -0.6, -0.2, 0.3, 0.93], torso: [0.08, -0.4, 0], head: [0, 0.36, 0], low: [0.03], legs: [-0.42, 0.34, 0.4, 0.22], tail: TAIL.over };
const drawL = { L: [0.72, 0.02, -0.7, 0.06, 0.04, 1], R: [-0.5, -0.5, 0.7, -0.12, 0.1, 0.98], torso: [0.02, 0.62, 0], head: [0, -0.55, 0], low: [0.055], lean: [-0.05], legs: [0.35, -0.5, 0.25, 0.5], tail: TAIL.over, shake: [0.4] },
  hitL = { L: [0.12, -0.02, 1, -0.03, -0.06, 1], R: [-0.8, -0.2, -0.56, -0.3, 0.15, 0.94], torso: [0.26, -0.66, 0], head: [-0.1, 0.55, 0], low: [0.09], lean: [0.12], legs: [-0.95, 0.75, 0.75, 0.2], tail: TAIL.back },
  drawR = { ...hitL, torso: [0.1, -0.72, 0], R: [-0.72, 0.02, -0.7, -0.06, 0.04, 1], low: [0.06] },
  hitR = { R: [-0.12, -0.02, 1, 0.03, -0.06, 1], L: [0.8, -0.2, -0.56, 0.3, 0.15, 0.94], torso: [0.28, 0.66, 0], head: [-0.1, -0.55, 0], low: [0.09], lean: [0.18], legs: [0.75, -0.95, 0.2, 0.75], tail: TAIL.back },
  cocked = { L: [0.55, 0.65, 0.35, -0.42, 0.75, -0.3], R: [-0.55, 0.65, 0.35, 0.42, 0.75, -0.3], torso: [-0.22, 0, 0], head: [0.12, 0, 0], low: [0.02], lean: [0.08], legs: [-0.35, 0.35, 0.35, 0.2], tail: TAIL.over, shake: [0.6] },
  cut = { L: [0.55, -0.45, 0.7, 0.86, -0.42, 0.3], R: [-0.55, -0.45, 0.7, -0.86, -0.42, 0.3], torso: [0.42, 0, 0], head: [-0.2, 0, 0], low: [0.12], lean: [0.2], legs: [-1.1, 0.7, 1, 0.35], tail: TAIL.back };
const arch = { ...pair([0.9, -0.25, 0.3, 0.75, -0.35, 0.55]), torso: [0.28, 0, 0], head: [-0.25, 0, 0], low: [0.12], legs: [-0.95, 0.35, 1.2, 0.75], tail: TAIL.over },
  stung = { ...pair([0.85, -0.2, -0.45, 0.8, -0.25, -0.5]), hips: [0.3, 0, 0], torso: [0.85, 0, 0], head: [-0.75, 0, 0], low: [0.24], lean: [0.14], legs: [-1.75, 0.65, 1.6, 0.75], tail: TAIL.stab };
const fly = { L: [0.45, -0.25, -0.85, 0.12, 0.05, 0.99], R: [-0.45, -0.25, -0.85, -0.12, 0.05, 0.99], hips: [0.85, 0, 0], torso: [0.12, 0, 0], head: [-0.75, 0, 0], legs: [0.45, 0.3, 0.55, 0.75], lift: [0.2], tail: TAIL.trail, wings: [0.2, 0, 1] },
  swept = { ...fly, L: [0.95, 0.1, 0.25, 0.95, -0.05, 0.3], R: [-0.95, 0.1, 0.25, -0.95, -0.05, 0.3], lift: [0.12] };
const gulp = { ...pair([0.62, 0.4, -0.65, -0.62, 0.4, -0.65]), torso: [0.18, 0, 0], head: [0.35, 0, 0], low: [0.05], legs: [-0.35, 0.15, 0.5, 0.35], tail: TAIL.over, shake: [0.7] },
  blaze = { ...pair([0.9, 0.35, 0.1, 0.88, 0.42, 0.2]), torso: [-0.36, 0, 0], head: [-0.42, 0, 0], legs: [-0.2, 0.22, 0.15, 0.15], tail: TAIL.back, wings: [0.55, -0.25, 0.7], shake: [1.6] };
export const hornetClips = {
  royal: [[0, duelist], [F(24), drawL], [F(30), { ...drawL, shake: [0.8] }], [F(35), hitL, slam], [F(41), hitL], [F(46), drawR], [F(51), hitR, slam], [F(57), hitR], [F(66), cocked], [F(70), cocked], [F(75), cut, slam], [F(88), cut], [F(112), duelist]],
  sting: [[0, duelist], [F(20), arch], [F(46), { ...arch, low: [0.15], shake: [1] }], [F(52), { ...arch, tail: TAIL.back, torso: [0.02, 0, 0], shake: [1.2] }], [F(58), stung, heave], [F(64), { ...stung, shake: [0.7] }], [F(104), { ...stung, torso: [0.68, 0, 0] }], [F(112), { ...stung, shake: [1] }], [F(122), { ...arch, tail: TAIL.back }], [F(133), duelist]],
  skim: [[0, duelist], [F(12), { ...fly, hips: [0.3, 0, 0], lift: [0.24] }], [F(38), { ...fly, hips: [0.62, 0, 0], lift: [0.2], shake: [0.5] }], [F(44), { ...fly, lift: [0.16] }, heave], [F(48), swept, slam], [F(54), swept], [F(66), { ...cut, lean: [0], low: [0.14] }, slam], [F(82), { ...cut, lean: [0] }], [F(102), duelist]],
  overdose: [[0, duelist], [F(10), { ...blaze, wings: [0.2, 0, 0.3], shake: [0.5] }], [F(20), gulp], [F(62), { ...gulp, torso: [0.42, 0, 0], low: [0.1], shake: [1.8] }], [F(70), blaze, slam], [F(94), { ...blaze, shake: [1] }], [F(111), duelist]],
};
const reel = { ...pair([0.95, -0.05, -0.4, 0.85, -0.4, 0.1]), torso: [-0.4, 0.2, 0.12], head: [-0.3, 0.2, 0], lean: [-0.08], legs: [-0.5, 0.3, 0.6, 0.35], low: [0.04], tail: TAIL.back },
  knelt = { ...pair([0.45, -0.75, 0.4, 0.45, -0.32, 0.8]), torso: [0.5, 0.08, 0.05], head: [0.4, 0, 0], low: [0.2], legs: [-1.4, 0.2, 1.75, 1.35], tail: TAIL.limp };
export function poseHornet(rig, { name, t, clip, pace = 0, phase = 0, age = 0, hold = 1, vials = 2, fury = 0 }) {
  const { bone, rest, spin } = rig;
  let now;
  if (name === 'attack' && hornetClips[clip]) now = keyed(base, hornetClips[clip], t);
  else {
    const calm = ['idle', 'pop', 'return'].includes(name),
      go = clamp(pace / 2.4),
      step = sin(phase);
    now = keyed(base, [[0, calm ? {} : duelist]], 0);
    now.torso = [now.torso[0] + 0.025 * sin(age * 1.6) + 0.14 * go, now.torso[1] * (1 - 0.5 * go) + 0.1 * step * go, 0.03 * step * go];
    now.head = [now.head[0] + 0.03 * sin(age * 1.6 - 0.5), now.head[1] * (1 - 0.5 * go) + (calm ? 0.3 * sin(age * 0.5) : 0), 0];
    now.legs = mix(now.legs, [-0.6 * step, 0.6 * step, 0.8 * max(0, -cos(phase)), 0.8 * max(0, cos(phase))], go);
    now.low = [now.low[0] + 0.015 * abs(cos(phase)) * go];
    if (name === 'stagger') {
      const k = slam(clamp(t / 0.14)) * (1 - smooth((t - hold + 0.4) / 0.4)),
        fall = keyed(base, [[0, reel], [0.55, { ...knelt, shake: [0.3] }]], t - 0.15);
      for (const key in now) now[key] = mix(now[key], fall[key], k);
    }
  }
  settle(rig, now, name === 'attack' ? clip : name, age);
  const jit = (now.shake[0] + 0.25 * fury) * 0.004;
  bone.hips.position.set(rest.hips[0] + jit * sin(age * 71), rest.hips[1] - now.low[0] + now.lift[0] + jit * sin(age * 83), rest.hips[2] + now.lean[0]);
  bone.hips.rotation.set(...now.hips);
  bone.torso.rotation.set(...now.torso, 'YXZ');
  bone.head.rotation.set(...now.head, 'YXZ');
  string(rig, ['armL', 'foreL'], REST, now.L);
  string(rig, ['armR', 'foreR'], flip(REST), now.R);
  // 尾巴一節一節慢半拍地擺。
  const tail = now.tail.map((v, i) => (i % 3 === 0 ? v + 0.09 * sin(age * 1.5 - i * 0.22) * (0.3 + i / 20) : v));
  string(rig, tails, COIL, tail);
  // 身子前傾時尾巴不跟著往地裡栽。
  if (now.hips[0] < 0.6) bone.tail0.quaternion.premultiply(level.setFromAxisAngle(X, -now.hips[0]));
  ['L', 'R'].forEach((s, i) => {
    const k = i ? -1 : 1,
      buzz = now.wings[2] * 0.62 * sin(age * 96) + 0.05 * sin(age * 2.2 + i);
    bone['leg' + s].rotation.x = now.legs[i];
    bone['shin' + s].rotation.x = now.legs[i + 2];
    bone['wing' + s].rotation.set(0, k * now.wings[1], k * (now.wings[0] + buzz), 'YZX');
    bone['low' + s].rotation.set(0, k * now.wings[1], k * (now.wings[0] * 0.6 - buzz * 0.8), 'YZX');
    // 用掉或撬掉的藥瓶不再掛在背上。
    bone['vial' + s].scale.setScalar(vials > (i ? 0 : 1) ? 1 : 1e-4);
  });
  spin.rotation.y = now.turn[0];
}
