// 團長第四階段的姿勢：停劍、斬斷主根、十三劍、對劍、把背留給玩家、壓住主根。前三條血沿用正式 Demo。
// 十三劍在 boss/poses/thirteen.mjs。+z 是正前方，+x 是她的左手邊，dx dy dz 是劍尖方向。
import { captainPose as before } from '../../models/poses.mjs';
import { pose } from '../../models/captain.mjs';
import { smooth, clamp, PI, sin } from '../../core/math.mjs';
import { FINALE } from '../rules/config.mjs';
import { thirteenPose } from './thirteen.mjs';
import { releasePose } from './release.mjs';
import { artsPose, relayed, relayPose } from './last-arts-pose.mjs';
import { artPose, claimPose, afterglow } from './arts-pose.mjs'; // 前三條血的每一招：時間軸
import { dimPose, duelPose, pausePose, pinPose, pullPose, rootPose, shieldPose } from './states.mjs';
const P = o => pose({ open: 0, lx: 0.3, ly: 0.95, lz: 0.12, lfx: 0.14, lfz: 0.18, rfx: -0.15, rfz: -0.18, rfa: -0.45, ...o });
const READY = P({ hy: -0.05, lean: 0.06, nod: 0, rx: -0.32, ry: 0.86, rz: 0.24, dx: -0.05, dy: -0.25, dz: 1 }),
  SALUTE = P({
    lean: -0.02, nod: 0, rx: -0.05, ry: 1.2, rz: 0.29, dx: 0.02, dy: 1, dz: 0.04, re: 0.2, lfx: 0.08, lfz: 0, rfx: -0.08, rfz: 0,
    rfa: -0.2, lx: 0.23, ly: 0.79, lz: 0.02,
  });
const HANG = P({
  hy: -0.04, lean: 0.26, nod: 0.6, rx: -0.3, ry: 0.8, rz: 0.14, dx: -0.08, dy: -0.96, dz: 0.24, lx: 0.26, ly: 0.76, lz: 0.1,
  lfz: 0.08, rfz: -0.06,
});
const BOW = P({
    hy: -0.01, lean: 0.03, nod: 0.5, rx: -0.3, ry: 0.85, rz: 0.1, dx: -0.12, dy: -0.92, dz: 0.32, lx: 0.26, ly: 0.82, lz: 0.05,
    lfx: 0.1, lfz: 0.02, rfx: -0.1, rfz: -0.03,
  }),
  LOOK = { ...BOW, nod: -0.04, lean: 0 }; // 在中央聚起來時垂著頭，花瓣落盡才抬眼
// 登場：跪在沉睡者面前，左手拂去肩上的霜；起身時雙翼由散開收攏
const TEND = {
  hy: -0.44, lean: 0.4, nod: 0.42, twist: -0.18, rx: -0.34, ry: 0.52, rz: 0.02, dx: -0.2, dy: -0.86, dz: 0.42, lx: 0.1, ly: 0.92,
  lz: 0.56, le: 0.1, lfx: 0.15, lfz: 0.3, lfa: 0.1, rfx: -0.14, rfz: -0.32, open: 0,
};
// 刻意把劍插進石板的時候：單挑開場、根潮、墜櫻、第十三劍被接住之後跪著撐住、拔不出來。其他時候劍尖碰到地就停住（core/motion.mjs 的 rest）
const STAB = 0.26,
  STABS = { roots: ['tele', 'strike', 'recover'], fall: ['tele', 'strike', 'recover'] };
const stabbed = b =>
  ['claim', 'crack'].includes(b.state) ||
  (b.state === 'finale' && b.fin?.phase === 'caught' && b.fin.t > 0.8) ||
  (b.bar < 3 && !!STABS[b.move]?.includes(b.state));
export function captainPose(b) {
  const [o, ...rest] = relayed(b) ? relayPose(b, stance) : stance(b);
  return [stabbed(b) ? { ...o, stab: STAB } : o, ...rest];
}
function stance(b) {
  const f = b.fin,
    k = b.dur ? clamp(b.t / b.dur) : 0;
  if (b.state === 'intro' && b.honour && (b.tend ? b.t > 5.3 : b.t < b.dur - 0.4)) return [SALUTE, 6]; // 玩家立了「信念不可動搖」：登場時向他行禮
  if (b.state === 'intro' && b.tend) {
    const t = b.t;
    if (t < 3.75) return [P({ ...TEND, lx: 0.1 + 0.13 * sin(t * 6.6), ly: 0.92 + 0.025 * sin(t * 13.2), look: -0.1 }), 16];
    if (t < 4.1) return [P({ ...TEND, lx: 0.22, ly: 0.8, lz: 0.4, nod: 0.3 }), 9];
    return [
      P({
        hy: -0.02, lean: 0.02, nod: 0.16 - 0.12 * smooth((t - 4.9) / 0.6), rx: -0.3, ry: 0.84, rz: 0.12, dx: -0.12, dy: -0.82,
        dz: 0.5, lx: 0.26, ly: 0.82, lz: 0.06, lfx: 0.12, lfz: 0.06, rfx: -0.12, rfz: -0.05,
        open: 0.95 * (1 - smooth((t - 4.75) / 1)), raise: 0.3 * (1 - smooth((t - 4.75) / 0.9)),
      }),
      6,
    ];
  }
  switch (b.state) {
    case 'sign':
      return [{ ...SALUTE, open: b.bar ? 0.4 : 0, raise: b.bar ? 0.05 : 0 }, 15]; // 玩家立了「不背擊」：出招前先舉劍示意
    case 'claim':
      return [claimPose(b), 60]; // 單挑開場：劍插進石板
    case 'cough':
      // 停劍；聽見咳嗽聲，抬頭往根壁看
      return [
        {
          ...HANG, open: 0.3 * (1 - k), raise: -0.1, nod: 0.6 - 0.75 * smooth((b.t - 3.2) / 1.4),
          look: 0.7 * sin(smooth((b.t - 3) / 2) * PI),
        },
        4,
      ];
    case 'oath':
      if (b.t < FINALE.reform.move) return [releasePose(b.t), 60]; // 反手從腰後割斷主根
      if (b.t < FINALE.reform.clear - 0.1) return [BOW, 9];
      if (b.t < FINALE.reform.clear + 0.5) return [LOOK, 4];
      return [SALUTE, 6]; // 化成花瓣，在中央現身，抬眼，行禮
    case 'finale':
      return f.phase === 'still' ? [SALUTE, 10] : thirteenPose(b) || [READY, 9]; // 十三劍：boss/poses/thirteen.mjs
    case 'shield':
      return [shieldPose(b), 60];
    case 'pull':
      return [pullPose(b), 60];
    case 'crack':
      return [pinPose(b), 8];
  }
  // 四招連擊
  const arts = artsPose(b);
  if (arts) return arts;
  if (b.state === 'root') return [rootPose(b), 60];
  if (b.state === 'pause') return [pausePose(b), 60];
  if (b.bar === 3) {
    const a = duelPose(b);
    if (a) return a;
  }
  if (b.bar < 3) {
    const a = artPose(b);
    if (a) return a;
  }
  // 打完大招轉暗：餘勢由 artPose 畫完，接著才垮下去
  if (b.state === 'dim') return [dimPose(b, afterglow(b)), 60];
  return before(b);
}
