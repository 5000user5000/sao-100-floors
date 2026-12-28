// 金境怪物共用的姿勢計算：關鍵姿勢之間的過渡、手臂的指向，以及尾巴和脖子這種一節接一節的部位。
// 每個姿勢都是一組數字陣列，所以可以直接混合。方向以軀幹為準，左邊在 +x。
import { T } from './kit.js';
import { smooth } from './blade-rig.js';

const { min, max } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const mix = (u, v, k) => u.map((x, i) => x + (v[i] - x) * k);
// 時間表：每格是 [秒, 姿勢, 過渡]。姿勢沒寫到的部位回到 base。
export function keyed(base, frames, t) {
  let i = 0;
  while (i < frames.length - 1 && t > frames[i + 1][0]) i++;
  const [t0, u] = frames[i],
    [t1, v, ease = smooth] = frames[min(i + 1, frames.length - 1)],
    k = t1 > t0 ? ease(clamp((t - t0) / (t1 - t0))) : 1,
    out = {};
  for (const key in base) out[key] = mix(u[key] ?? base[key], v[key] ?? base[key], k);
  return out;
}
// 換動作時從上一個姿勢接過來，不跳一下。
export function settle(rig, now, mark, age, time = 0.17) {
  if (rig.mark !== mark) Object.assign(rig, { mark, from: rig.last ?? null, since: age });
  const k = rig.from ? smooth((age - rig.since) / time) : 1;
  if (k < 1) for (const key in now) now[key] = mix(rig.from[key], now[key], k);
  else rig.from = null;
  rig.last = now;
}
const from = new T.Vector3(),
  to = new T.Vector3(),
  back = new T.Quaternion(),
  now = new T.Quaternion(),
  last = new T.Quaternion();
// 一串骨頭各自指向哪裡。rest 是綁定時的方向，dirs 是現在的方向，每三個數字一節。
export function string(rig, names, rest, dirs, mirror = 1) {
  last.identity();
  names.forEach((name, i) => {
    from.set(rest[i * 3] * mirror, rest[i * 3 + 1], rest[i * 3 + 2]).normalize();
    to.set(dirs[i * 3] * mirror, dirs[i * 3 + 1], dirs[i * 3 + 2]).normalize();
    now.setFromUnitVectors(from, to);
    rig.bone[name].quaternion.copy(back.copy(last).invert()).multiply(now);
    last.copy(now);
  });
}
// 依各節的端點算出每節的方向。
export const along = (points) => points.slice(1).flatMap((p, i) => p.map((v, k) => v - points[i][k]));
// 背上一對翅膀，各分內外兩節。wings 是上揚、往後掠、外節收合，beat 是這一刻拍到哪裡。
export function fan(rig, [lift, sweep, fold], beat) {
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    rig.bone['wing' + s].rotation.set(0, k * sweep, k * (lift + beat), 'YZX');
    rig.bone['tip' + s].rotation.set(0, k * clamp(fold * 0.7, -0.4, 1.1), k * (beat * 0.55 - fold * 0.4), 'YZX');
  }
}
const joint = new T.Vector3();
// 兩條腿站在地上：先決定腳踝落在哪裡，再反推膝蓋，膝朝前。pose 裡的 legs 是往前、往後邁多開，
// lift 是走路時抬起來的那一隻。plan 裡腿骨、脛骨、踝的名字依序給在 names。傳回兩條腿各轉了多少，腳掌要扣掉它。
export function stand(rig, names, now, lift = 0) {
  return ['L', 'R'].map((s, i) => {
    const [a, b, c] = names.map((k) => rig.rest[k + s]),
      l1 = Math.hypot(b[1] - a[1], b[2] - a[2]),
      l2 = Math.hypot(c[1] - b[1], c[2] - b[2]),
      hips = rig.bone.hips;
    joint.set(a[0] - rig.rest.hips[0], a[1] - rig.rest.hips[1], a[2] - rig.rest.hips[2]).applyQuaternion(hips.quaternion).add(hips.position);
    const far = l1 + l2 - 0.004,
      y = c[1] + lift * max(0, now.legs[i + 2] - 0.2),
      dy = min(joint.y - 0.03, joint.y - y),
      room = Math.sqrt(max(0, far * far - dy * dy)),
      dz = min(room, max(-room, c[2] - joint.z - Math.sin(now.legs[i]) * (l1 + l2) * 0.95)),
      dist = max(Math.abs(l1 - l2) + 0.01, Math.hypot(dz, dy)),
      line = Math.atan2(dy, dz),
      A = line - Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)),
      B = Math.atan2(joint.y - l1 * Math.sin(A) - (joint.y - dist * Math.sin(line)), dist * Math.cos(line) - l1 * Math.cos(A)),
      ta = A - Math.atan2(a[1] - b[1], b[2] - a[2]),
      tb = B - Math.atan2(b[1] - c[1], c[2] - b[2]),
      lean = hips.rotation.x;
    rig.bone[names[0] + s].rotation.x = ta - lean;
    rig.bone[names[1] + s].rotation.x = tb - ta;
    return tb;
  });
}
