// 眠櫻庭用的姿勢。index.html 的 import map 把正式 Demo 的 models/poses.mjs 換成本檔。
// 庭院的寫法是 me.pose(...fighterPose(p, b, CFG), dt)，所以這裡一定只能回傳兩個值：多一個，就會被當成這一格的時間。
// 額外的轉身角度另外記在 turn，由 boss/court.mjs 加到玩家身上。
import { fighterPose as full, PARRIED } from '../../core/poses.mjs';
export { idle, pose } from '../../core/poses.mjs';
export { captainPose } from './poses.mjs';
import { floatPose } from './float-pose.mjs';
import { floating } from '../rules/airborne.mjs';
export const turn = { player: 0 };
// 彈開之後過了幾秒（真實時間，由 boss/court.mjs 更新）。那段時間遊戲放慢，撥劍的動作不能跟著慢
export const swat = { t: 9 };
export function fighterPose(a, b, CFG) {
  if (a.who === 'player' && a.state === 'guard' && swat.t < 0.42) return [{ ...PARRIED(swat.t), blend: 140 }, 60];
  // 被櫻滅打離地面：舉著劍的時候兩腳懸空，其他時候身體往後仰
  if (a.who === 'player' && floating(a)) {
    turn.player = 0;
    if (a.state !== 'guard') return [floatPose(a, a.t), 9];
    const [q] = full(a, b, CFG);
    return [{ ...q, air: 1, lfy: 0.24, rfy: 0.14, lfz: 0.26, rfz: -0.16, hy: 0, lean: -0.08 }, 20];
  }
  const [to, rate, spin = 0] = full(a, b, CFG);
  if (a.who === 'player') turn.player = spin;
  return [to, rate];
}
