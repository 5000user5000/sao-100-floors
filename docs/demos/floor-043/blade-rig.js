// 拿長兵器的人形怪物共用的姿勢計算。手由目標位置反推手肘，兩隻手才握得住同一把武器。
// 尺寸以身高為一，面向 +z，左手在 +x。蒼骨、凱爾薩斯和鹿神各有自己的骨架和招式表。
import { T } from './kit.js';

const { sin, cos, min, max, abs, sqrt, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)),
  // slam 出手快、收得慢，heave 越甩越快。
  slam = (t) => 1 - (1 - t) ** 3,
  heave = (t) => t * t;
// 左右對稱的關節和蒙皮用的膠囊。
export const both = (name, parent, at, caps) =>
  ['L', 'R'].map((s) => {
    const k = s === 'L' ? 1 : -1,
      flip = ([x, y, z]) => [k * x, y, z];
    return { name: name + s, parent: parent.replace('*', s), at: flip(at), caps: caps.map(([a, b, r]) => [flip(a), flip(b), r]) };
  });
const mix = (u, v, k) => u.map((x, i) => x + (v[i] - x) * k);
function at(base, frames, t) {
  let i = 0;
  while (i < frames.length - 1 && t > frames[i + 1][0]) i++;
  const [t0, u] = frames[i],
    [t1, v, ease = (x) => x] = frames[min(i + 1, frames.length - 1)],
    k = t1 > t0 ? ease(clamp((t - t0) / (t1 - t0))) : 1,
    out = {};
  for (const key in base) out[key] = mix(u[key] ?? base[key], v[key] ?? base[key], k);
  return out;
}

const P = new T.Vector3(),
  D = new T.Vector3(),
  E = new T.Vector3(),
  pole = new T.Vector3(),
  u = new T.Vector3(),
  w = new T.Vector3(),
  goal = new T.Vector3(),
  Y = new T.Vector3(0, 1, 0),
  qh = new T.Quaternion(),
  qt = new T.Quaternion(),
  qa = new T.Quaternion(),
  qf = new T.Quaternion(),
  qs = new T.Quaternion(),
  back = new T.Quaternion();
const vec = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
// 上臂和前臂：手要到 goal，手肘朝外、朝下彎。
function reach(rig, HAND, side, target) {
  const A = rig.rest['arm' + side],
    M = rig.rest['fore' + side],
    h = HAND[side],
    s = side === 'L' ? 1 : -1;
  // 肩膀現在在哪裡。
  P.set(...vec(rig.rest.torso, A)).applyQuaternion(qt).add(u.set(...vec(rig.rest.hips, rig.rest.torso)).applyQuaternion(qh)).add(rig.bone.hips.position);
  const a = Math.hypot(...vec(A, M)),
    b = Math.hypot(...vec(M, h));
  D.copy(target).sub(P);
  const d = clamp(D.length(), abs(a - b) + 0.01, a + b - 0.004);
  D.normalize();
  const x = (a * a - b * b + d * d) / (2 * d);
  pole.set(s * 0.75, -0.55, -0.35);
  pole.addScaledVector(D, -pole.dot(D)).normalize();
  E.copy(P).addScaledVector(D, x).addScaledVector(pole, sqrt(max(0, a * a - x * x)));
  goal.copy(P).addScaledVector(D, d);
  qa.setFromUnitVectors(u.set(...vec(A, M)).normalize(), w.copy(E).sub(P).normalize());
  qf.setFromUnitVectors(u.set(...vec(M, h)).normalize(), w.copy(goal).sub(E).normalize());
  rig.bone['arm' + side].quaternion.copy(back.copy(qt).invert()).multiply(qa);
  rig.bone['fore' + side].quaternion.copy(back.copy(qa).invert()).multiply(qf);
}
const spot = new T.Vector3(),
  dir = new T.Vector3(),
  roll = new T.Quaternion();
// base 是平常的架勢，clips 是每一招的關鍵姿勢，hand 是手掌的位置。bound 是還沒現身時的姿勢。
// reel、spent 是被破招的兩段。grip 是兩手隔多遠，heft 是身子多沉，extra 收尾時再擺翅膀之類的東西。
export function createPoser({ base, clips, hand, bound, reel, spent, grip = -0.085, heft = 1, stride = 0.55, extra = null }) {
  // state 有 name、t、clip、seized，pace 是走多快，age 用來做呼吸。
  return function pose(rig, { name, t, clip, seized, pace = 0, phase = 0, age = 0, hold = 1 }) {
    const { bone, rest, spin } = rig;
    let now;
    if (name === 'attack') now = at(base, seized ? clips.seized : clips[clip], t);
    else if (name === 'rise') now = at(base, clips.rise, t);
    else {
      const go = clamp(pace / 2.4),
        step = sin(phase),
        kneel = name === 'bound';
      now = at(base, [[0, kneel ? bound : {}]], 0);
      // 呼吸很沉，走路每一步整個身子都壓下去。
      now.torso = mix(now.torso, [now.torso[0] + 0.03 * sin(age * 1.25) + 0.1 * go, now.torso[1] + 0.16 * step * go, now.torso[2] + 0.07 * heft * step * go], 1);
      now.head = [now.head[0] + 0.03 * sin(age * 1.25 - 0.6) - 0.06 * go, now.head[1] - 0.12 * step * go, 0];
      if (!kneel) {
        now.legs = mix(now.legs, [-stride * step, stride * step, 0.6 * max(0, -cos(phase)), 0.6 * max(0, cos(phase))], go);
        now.low = [base.low[0] + 0.022 * heft * abs(cos(phase)) * go];
        now.H = [now.H[0], now.H[1] + 0.006 * sin(age * 1.25) + 0.012 * step * go, now.H[2] + 0.03 * step * go];
        now.G = [now.G[0], now.G[1] + 0.006 * sin(age * 1.25), now.G[2] + 0.12 * step * go];
      }
      if (name === 'stagger') {
        const k = slam(clamp(t / 0.16)) * (1 - smooth((t - hold + 0.55) / 0.55)),
          drop = smooth((t - 0.2) / 0.5),
          fall = at(base, [[0, reel], [1, { ...spent, shake: [0.4] }]], drop);
        for (const key in now) now[key] = mix(now[key], fall[key], k);
      }
    }
    // 換動作時從上一個姿勢接過來。
    const mark = name === 'attack' ? clip + !!seized : name;
    if (rig.mark !== mark) Object.assign(rig, { mark, from: rig.last ?? null, since: age });
    const k = rig.from ? smooth((age - rig.since) / 0.18) : 1;
    if (k < 1) for (const key in now) now[key] = mix(rig.from[key], now[key], k);
    else rig.from = null;
    rig.last = now;
    const jit = now.shake[0] * 0.006;
    bone.hips.position.set(rest.hips[0] + jit * sin(age * 71), rest.hips[1] - now.low[0] + jit * sin(age * 83), rest.hips[2] + now.lean[0]);
    bone.hips.rotation.set(...now.hips);
    bone.torso.rotation.set(...now.torso, 'YXZ');
    bone.head.rotation.set(...now.head, 'YXZ');
    qh.copy(bone.hips.quaternion);
    qt.copy(qh).multiply(bone.torso.quaternion);
    spot.set(now.H[0] + jit * sin(age * 61), now.H[1] - now.low[0] * 0.5, now.H[2]);
    dir.set(...now.S).normalize();
    reach(rig, hand, 'R', spot);
    // 劍的方向不跟著手腕走。
    roll.setFromAxisAngle(Y, (now.W[0] * PI) / 2);
    qs.setFromUnitVectors(Y, dir).multiply(roll);
    bone.sword.quaternion.copy(back.copy(qf).invert()).multiply(qs);
    const held = goal.clone().addScaledVector(dir, now.gap?.[0] ?? grip);
    reach(rig, hand, 'L', held.lerp(u.set(...now.G), 1 - now.grip[0]));
    // 左手另有兵器或盾牌：Z 是指的方向，V 是繞著自己轉多少。
    if (now.Z && bone.blade) {
      dir.set(...now.Z).normalize();
      roll.setFromAxisAngle(Y, (now.V[0] * PI) / 2);
      qs.setFromUnitVectors(Y, dir).multiply(roll);
      bone.blade.quaternion.copy(back.copy(qf).invert()).multiply(qs);
    }
    ['L', 'R'].forEach((s, i) => {
      bone['leg' + s].rotation.x = now.legs[i];
      bone['shin' + s].rotation.x = now.legs[i + 2];
    });
    spin.rotation.y = now.turn[0];
    extra?.(rig, now, age, name);
    if (now.turn[0] > 6) now.turn = [now.turn[0] % (2 * PI)];
  };
}
