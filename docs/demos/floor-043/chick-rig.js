// 囚羽雛怪的骨架和動作：圓滾滾的身子、頭盔連著長喙、兩隻鐮刀翅，胸前掛著鳥籠，籠裡是冷晶囊。
// 尺寸以身高為一，面向 +z，左邊在 +x。
import { slam, smooth, heave } from './blade-rig.js';
import { clamp, keyed, mix, settle } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, max, abs, hypot } = Math;
const SIZE = 0.909,
  MID = -0.135,
  at = (x, y, z) => [x / SIZE, y / SIZE, (z - MID) / SIZE];
const pair = (name, parent, x, y, z, caps = []) => [1, -1].map((k) => ({ name: name + (k > 0 ? 'L' : 'R'), parent: parent.replace('*', k > 0 ? 'L' : 'R'), at: at(k * x, y, z), caps }));
const plan = [
  { name: 'body', parent: null, at: at(0, 0.2, -0.13), caps: [[at(0, 0.3, -0.15), at(0, 0.55, -0.12), 0.2]] },
  { name: 'head', parent: 'body', at: at(0, 0.61, -0.12), caps: [] },
  { name: 'cage', parent: 'body', at: at(0, 0.57, 0.02), caps: [] },
  { name: 'orb', parent: 'cage', at: at(0.005, 0.345, 0.075), caps: [] },
  ...pair('wing', 'body', 0.17, 0.575, -0.12),
  ...pair('hook', 'wing*', 0.335, 0.365, -0.07),
  ...pair('leg', 'body', 0.095, 0.165, -0.14),
];
export const bindChick = (source) =>
  bind('chick', source, {
    plan,
    soft: 0.02,
    prep(geo) {
      const p = geo.attributes.position,
        own = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          a = abs(x),
          s = x > 0 ? 'L' : 'R';
        p.setXYZ(i, ...at(x, y, z));
        const rim = 0.586 - z * 0.148;
        if (y > rim) own.push('head');
        else if (y < 0.148 && a < 0.26) own.push('leg' + s);
        else if (hypot(x - 0.005, y - 0.345) < 0.054 && y > 0.312 && z < 0.135 && z > -0.06) own.push('orb');
        else if (z > 0.004 && a < 0.15 && y > 0.262) own.push('cage');
        else {
          const edge = y > 0.36 ? 0.148 + (0.6 - y) * 0.24 : 0.215,
            w = smooth((a - edge) / 0.045),
            h = smooth((a - 0.315) / 0.03);
          own.push(w <= 0 ? 'body' : [['body', 1 - w], ['wing' + s, w * (1 - h)], ['hook' + s, w * h]]);
        }
      }
      return own;
    },
  });
// y、z 是身體的升降和前後，tilt、head 是俯仰、轉身、側傾。L、R 是翅膀的上揚、往前掃、扭轉，hook 是鐮刀的收放。
// legs 是兩腿前後，cage 是籠子晃多少。
const base = { y: [0], z: [0], tilt: [0, 0, 0], head: [0, 0, 0], L: [0, 0, 0], R: [0, 0, 0], hook: [0, 0], legs: [0, 0], cage: [0], shake: [0] };
const ready = { L: [0.5, 0.5, 0], R: [0.5, 0.5, 0], tilt: [0.12, 0, 0], head: [-0.08, 0, 0] };
const clips = {
  // 三下亂剪：左、右、合攏。
  flurry: {
    wind: [[0, {}], [0.6, { L: [1.1, -0.7, 0], R: [0.5, 0.2, 0], hook: [0.5, 0], tilt: [-0.12, 0.45, 0], head: [0.05, -0.3, 0], y: [-0.03], cage: [0.2] }], [1, { L: [1.25, -0.85, 0], R: [0.5, 0.2, 0], hook: [0.6, 0], tilt: [-0.14, 0.55, 0], head: [0.05, -0.35, 0], y: [-0.045], shake: [0.8], cage: [0.25] }]],
    out: [[0, { L: [0.7, 1.5, 0], R: [1.1, -0.6, 0], hook: [-0.5, 0.5], tilt: [0.2, -0.45, 0], head: [0, 0.3, 0], cage: [-0.3], legs: [0.3, -0.3] }], [0.17, { L: [0.6, 1.3, 0], R: [1.25, -0.8, 0], hook: [-0.3, 0.6], tilt: [0.1, -0.55, 0], head: [0, 0.35, 0] }], [0.24, { R: [0.7, 1.5, 0], L: [1.1, -0.5, 0], hook: [0.5, -0.5], tilt: [0.22, 0.45, 0], head: [0, -0.3, 0], cage: [-0.3], legs: [-0.3, 0.3] }, slam], [0.4, { L: [1.35, -0.7, 0], R: [1.35, -0.7, 0], hook: [0.6, 0.6], tilt: [-0.18, 0, 0] }], [0.48, { L: [0.55, 1.6, 0], R: [0.55, 1.6, 0], hook: [-0.5, -0.5], tilt: [0.36, 0, 0], head: [-0.2, 0, 0], cage: [-0.4], z: [0.08] }, slam], [0.7, { L: [0.55, 1.5, 0], R: [0.55, 1.5, 0], tilt: [0.32, 0, 0], head: [-0.2, 0, 0] }], [1.25, {}]],
  },
  // 縮頭蹲低，整隻射出去。
  peck: {
    wind: [[0, {}], [0.55, { tilt: [-0.28, 0, 0], head: [0.3, 0, 0], L: [0.9, -0.9, 0], R: [0.9, -0.9, 0], y: [-0.05], z: [-0.08], legs: [0.35, -0.2], cage: [0.2] }], [1, { tilt: [-0.34, 0, 0], head: [0.4, 0, 0], L: [1.1, -1.1, 0], R: [1.1, -1.1, 0], y: [-0.075], z: [-0.12], legs: [0.4, -0.2], shake: [1.2], cage: [0.3] }]],
    out: [[0, { tilt: [0.75, 0, 0], head: [-0.62, 0, 0], L: [0.5, -1.25, 0], R: [0.5, -1.25, 0], y: [0.08], z: [0.1], legs: [-0.7, -0.6], cage: [-0.6] }], [0.3, { tilt: [0.75, 0, 0], head: [-0.62, 0, 0], L: [0.5, -1.25, 0], R: [0.5, -1.25, 0], y: [0.04], z: [0.1], legs: [-0.6, -0.5], cage: [-0.5] }], [0.4, { tilt: [0.5, 0, 0], head: [-0.1, 0, 0], y: [-0.06], shake: [1.2], L: [1, 0.2, 0], R: [1, 0.2, 0] }, slam], [1.4, {}]],
  },
};
const reel = { tilt: [-0.42, 0.12, 0.16], head: [-0.3, 0.2, 0.1], L: [1.5, -0.2, 0], R: [1.4, -0.3, 0], legs: [0.4, -0.1], cage: [0.5], z: [-0.05] },
  dizzy = { tilt: [0.1, 0, 0.1], head: [0.25, 0, 0.18], L: [-0.15, 0.2, 0], R: [-0.1, 0.3, 0], y: [-0.05], cage: [0.1] };
export function poseChick(rig, { name, t, wind = 1, clip, pace = 0, phase = 0, age = 0, hold = 1 }) {
  const { bone, rest } = rig;
  let now;
  if (name === 'attack') now = t < wind ? keyed(base, clips[clip].wind, t / wind) : keyed(base, clips[clip].out, t - wind);
  else {
    const calm = ['idle', 'return', 'sat', 'pop'].includes(name);
    now = keyed(base, [[0, calm ? {} : ready]], 0);
    // 站著時東張西望，偶爾抖一下翅膀。
    const look = sin(age * 0.7 + (rig.quirk ?? 0)) + 0.5 * sin(age * 1.9),
      ruffle = max(0, sin(age * 0.45 + (rig.quirk ?? 0))) ** 24;
    now.y = [now.y[0] + 0.006 * sin(age * 2.6)];
    if (calm) now.head = [0.05 * sin(age * 1.3), 0.32 * look, 0.12 * sin(age * 0.9)];
    now.L = [now.L[0] + 0.05 * sin(age * 2.6) + ruffle * (0.5 + 0.35 * sin(age * 34)), now.L[1], 0];
    now.R = [now.R[0] + 0.05 * sin(age * 2.6 + 0.4) + ruffle * (0.5 + 0.35 * sin(age * 34 + 1)), now.R[1], 0];
    if (name === 'sat') Object.assign(now, { y: [-0.1 + 0.008 * sin(age * 2)], tilt: [-0.08, 0, 0.05 * sin(age * 1.1)], legs: [-0.9, -0.9] });
    if (name === 'stagger') {
      const k = slam(clamp(t / 0.14)) * (1 - smooth((t - hold + 0.35) / 0.35)),
        fall = keyed(base, [[0, reel], [0.4, dizzy]], t - 0.12);
      for (const key in now) now[key] = mix(now[key], fall[key], k);
    }
  }
  // 企鵝似的左搖右擺，跑起來翅膀往後張。
  const go = clamp(pace / 2.4);
  if (go > 0) {
    now.legs = [now.legs[0] + 0.62 * sin(phase) * go, now.legs[1] - 0.62 * sin(phase) * go];
    now.tilt = [now.tilt[0] + 0.1 * go, now.tilt[1] + 0.1 * sin(phase) * go, now.tilt[2] + 0.13 * cos(phase) * go];
    now.y = [now.y[0] + 0.022 * abs(cos(phase)) * go];
    now.head = [now.head[0] - 0.08 * go, now.head[1] * (1 - go), now.head[2] - 0.1 * cos(phase) * go];
    now.cage = [now.cage[0] + 0.14 * sin(phase * 2) * go];
  }
  settle(rig, now, name === 'attack' ? clip + (t < wind) : name, age, name === 'attack' && t >= wind ? 0.07 : 0.17);
  const jit = now.shake[0] * 0.005;
  bone.body.position.set(rest.body[0] + jit * sin(age * 71), rest.body[1] + now.y[0] + jit * sin(age * 83), rest.body[2] + now.z[0]);
  bone.body.rotation.set(...now.tilt, 'YXZ');
  bone.head.rotation.set(...now.head, 'YXZ');
  // 籠子後半截嵌在肚子裡，只能晃一點點；晶囊在裡頭滾得比較開。
  bone.cage.rotation.set(now.cage[0] * 0.12 + 0.012 * sin(age * 2.2), 0, 0.015 * sin(age * 1.7));
  bone.orb.position.set(rest.orb[0] - rest.cage[0] + 0.02 * sin(age * 1.7) - now.tilt[2] * 0.12, rest.orb[1] - rest.cage[1], rest.orb[2] - rest.cage[2] - now.cage[0] * 0.05);
  for (const [s, k, W, h, i] of [['L', 1, now.L, now.hook[0], 0], ['R', -1, now.R, now.hook[1], 1]]) {
    // 往前掃是繞著身體的豎軸往正前方收。
    bone['wing' + s].rotation.set(W[2], -k * W[1], k * W[0], 'YZX');
    bone['hook' + s].rotation.set(0, k * h, 0);
    bone['leg' + s].rotation.set(now.legs[i] - now.tilt[0], 0, -now.tilt[2] * 0.8);
  }
  // 倒下以後冷晶囊已經滾出去。
  bone.orb.scale.setScalar(rig.empty ? 1e-4 : 1);
}
