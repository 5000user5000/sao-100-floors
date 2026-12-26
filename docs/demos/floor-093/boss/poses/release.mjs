// 斬斷主根（floors/floor-093/boss.md §6「第四階段：歸誓」：她反手斬斷背後的主根）。層主 2026-12-25：反手從腰後割斷。
//   把劍轉成反握 → 左手往後抓住主根、拉緊 → 劍送到腰後，壓在根上 → 停一拍 → 往外拉斷，身體跟著往前一衝 → 站直，花瓣落下來。
// 秒數從「oath」這一段開始算，和 config.mjs 的 FINALE.release 對好：grab 抓住、lay 劍壓上去、cut 割斷。根與舊旗在 boss/cut-root.mjs。
import { REST } from '../../models/captain.mjs';
import { timeline } from '../../core/motion.mjs';
import { FINALE } from '../rules/config.mjs';

const { grab, lay, cut } = FINALE.release,
  B = {
    open: 0, wrap: 0, raise: 0, re: 0, le: 0, flip: 0, nod: 0, look: 0, lfx: 0.12, lfz: 0.08, lfy: 0, lfa: 0.2, rfx: -0.13,
    rfz: -0.08, rfy: 0, rfa: -0.4,
  },
  // 劍壓在主根上，劍身橫過腰後，由右往左
  LAID = {
    hy: -0.1, lean: 0.17, twist: -0.02, nod: 0.44, look: 0.08, rx: -0.27, ry: 1.17, rz: -0.2, dx: 0.98, dy: -0.08, dz: -0.12,
    re: 0.25, flip: 1, lx: 0.15, ly: 1, lz: -0.37, le: 0.1, open: 0.95, raise: 0.5, wrap: -0.2, lfx: 0.15, lfz: 0.2, rfx: -0.16,
    rfz: -0.18,
  };
const line = timeline(
  [
    [
      0,
      {
        hy: -0.04, lean: 0.26, nod: -0.1, rx: -0.3, ry: 0.8, rz: 0.14, dx: -0.08, dy: -0.96, dz: 0.24, lx: 0.26, ly: 0.76,
        lz: 0.1, raise: -0.1,
      },
    ],
    // 吸一口氣，劍往前帶一點
    [
      0.4,
      {
        hy: -0.01, lean: 0.03, nod: 0.26, rx: -0.33, ry: 0.96, rz: 0.27, dx: -0.2, dy: -0.52, dz: 0.83, lx: 0.3, ly: 0.9,
        lz: -0.02, open: 0.2, raise: 0.05,
      },
    ],
    // 劍在手裡翻半圈，由前往下、往後甩
    [
      0.7,
      {
        hy: -0.03, lean: 0.05, twist: 0.2, nod: 0.22, look: 0.25, rx: -0.38, ry: 1.02, rz: 0.12, dx: -0.22, dy: -0.92, dz: -0.3,
        flip: 0.55, lx: 0.25, ly: 1, lz: -0.21, open: 0.62, raise: 0.3, wrap: -0.1, lfz: 0.13, rfz: -0.12,
      },
    ],
    // 左手抓住主根，回頭看它
    [
      grab,
      {
        hy: -0.05, hyaw: 0.08, lean: 0.09, twist: 0.36, nod: 0.18, look: 0.55, rx: -0.4, ry: 1.08, rz: -0.02, dx: -0.12, dy: -0.2,
        dz: -0.97, re: 0.15, flip: 1, lx: 0.05, ly: 1.08, lz: -0.35, le: 0.1, open: 0.92, raise: 0.48, wrap: -0.2, lfz: 0.17,
        rfz: -0.16,
      },
    ],
    // 往外扯緊，身體往前頂住；劍從外側繞進來
    [
      (grab + lay) / 2,
      {
        ...LAID, hyaw: 0.05, lean: 0.2, twist: 0.26, nod: 0.3, look: 0.32, rx: -0.38, ry: 1.2, rz: -0.13, dx: 0.42, dy: 0.12,
        dz: -0.9,
      },
    ],
    [lay, LAID],
    // 停一拍：只有力氣慢慢壓上去
    [cut - 0.16, { ...LAID, hy: -0.13, lean: 0.21, nod: 0.5, twist: 0.05, ry: 1.155, rx: -0.262 }],
    [
      cut,
      {
        ...LAID, hy: -0.12, hyaw: -0.06, lean: 0.2, twist: -0.3, nod: 0.24, look: 0, rx: -0.41, ry: 1.07, rz: -0.17, dx: 0.6,
        dy: -0.16, dz: -0.78,
      },
    ],
    [
      cut + 0.12,
      {
        ...LAID, hy: -0.13, hyaw: -0.2, lean: 0.26, twist: -0.6, nod: 0, look: 0, rx: -0.53, ry: 1.03, rz: 0.01, dx: -0.38,
        dy: -0.14, dz: -0.91, lx: 0.32, ly: 1.02, lz: -0.34, raise: 0.6,
      },
    ],
    // 繃緊的力氣一下子沒了，人往前踏出半步才站住
    [
      cut + 0.29,
      {
        hy: -0.2, hz: 0.1, hyaw: -0.28, lean: 0.36, twist: -0.74, nod: 0.06, rx: -0.52, ry: 1, rz: 0.2, dx: -0.96, dy: -0.12,
        dz: -0.24, re: 0, flip: 1, lx: 0.47, ly: 1.08, lz: -0.13, open: 1, raise: 0.7, lfx: 0.16, lfz: 0.42, rfx: -0.16,
        rfz: -0.3,
      },
    ],
    [
      cut + 0.7,
      {
        hy: -0.11, hz: 0.05, hyaw: -0.16, lean: 0.25, twist: -0.42, nod: 0.36, rx: -0.45, ry: 0.92, rz: 0.17, dx: -0.8, dy: -0.52,
        dz: -0.3, flip: 1, lx: 0.37, ly: 0.9, lz: 0.03, lfx: 0.15, lfz: 0.34, rfx: -0.15, rfz: -0.24,
      },
    ],
    [
      cut + 1.25,
      {
        hy: -0.02, lean: 0.09, nod: 0.4, rx: -0.32, ry: 0.84, rz: 0.08, dx: -0.24, dy: -0.82, dz: -0.52, flip: 1, lx: 0.26,
        ly: 0.8, lz: 0.06, lfz: 0.12, rfz: -0.08,
      },
    ],
  ].map(([t, q]) => [t, { ...REST, ...B, ...q }]),
  'release',
);
export const releasePose = t => line(t);
