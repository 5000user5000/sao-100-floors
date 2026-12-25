// 團長在招式以外的動作（層主 2026-12-25：優化動作）：光環轉暗的喘息、被主根拉住、換血條、第四階段的對劍、把背留給玩家、壓住主根。
// 以前每一種都是一個靜止的姿勢加一點呼吸，或兩個姿勢瞬間切換；現在都有起、承、收。只管看起來怎麼動，時間長短照規則給的 b.dur。
// 寫法同 arts-pose.mjs：+z 正前方、+x 她的左手邊；dx dy dz 是劍尖方向。
import { P, READY, CF, CL, CR, LO, OH, TC, TE } from './arts-pose.mjs';
import { timeline } from '../../core/motion.mjs';
import { rebound } from '../../core/rebound.mjs';
import { PI, max, sin, smooth } from '../../core/math.mjs';

const line = (key, list, base = {}) =>
  timeline(
    list.map(([t, q]) => [t, P({ ...base, ...q })]),
    key,
  );

/* ---------- 光環轉暗：劍垂下去，喘；快結束時抬頭、把劍提起來，看得出破綻要沒了 ---------- */
const SAG = {
    hy: -0.17, hz: 0.02, hyaw: -0.08, lean: 0.44, twist: -0.1, nod: 0.6, rx: -0.27, ry: 0.77, rz: 0.24, dx: -0.1, dy: -0.92,
    dz: 0.4, lx: 0.2, ly: 0.72, lz: 0.24, lfx: 0.17, lfz: 0.24, rfx: -0.17, rfz: -0.2, open: 0.06, raise: -0.12,
  },
  // 規則給的長度不一定是 2.5 秒（立誓時會多半秒），所以分成「垮下去」與「提起來」兩段，各自對齊頭尾
  sagLine = line('sag', [
    [0, { ...READY, lean: 0.16, nod: 0.1, open: 0.3 }],
    [0.16, { ...SAG, hy: -0.07, hz: -0.05, lean: 0.12, nod: 0.24, ry: 0.88, dy: -0.7, dz: 0.7, ly: 0.9, open: 0.3, raise: 0.05 }],
    [0.42, { ...SAG, hy: -0.2, lean: 0.52, nod: 0.72 }],
    [0.72, SAG],
    [1.5, { ...SAG, lean: 0.4, nod: 0.54 }],
  ]),
  wakeLine = b =>
    line('wake' + (b ? 1 : 0), [
      [0, { ...SAG, lean: 0.4, nod: 0.54 }],
      [0.3, { ...SAG, hy: -0.13, lean: 0.27, nod: 0.12, ry: 0.8, ly: 0.8, open: b ? 0.25 : 0.05 }],
      [
        0.62,
        { ...READY, hy: -0.07, lean: 0.1, nod: -0.04, ry: 0.92, rz: 0.24, dy: -0.52, dz: 0.86, open: b ? 0.7 : 0.1, raise: 0.18 },
      ],
      [0.85, { ...READY, open: b ? 0.62 : 0, raise: b ? 0.05 : 0 }],
    ]),
  wake = [wakeLine(0), wakeLine(1)];
// 喘氣：肩膀、頭與手跟著起伏，越到後面越小
const breathe = (o, t, k) => {
  const a = sin(t * 4.1),
    c = sin(t * 4.1 - 0.8);
  return {
    ...o, hy: o.hy + 0.012 * a * k, lean: o.lean - 0.05 * a * k, nod: o.nod + 0.05 * c * k, ry: o.ry + 0.022 * a * k,
    ly: o.ly + 0.026 * a * k, open: o.open + 0.05 * c * k,
  };
};
const WAKE = 0.85;
export function dimPose(b, from = 0) {
  const left = b.dur - b.t;
  if (left < WAKE) return wake[b.bar ? 1 : 0](WAKE - left);
  const t = max(0, b.t - from);
  return breathe(sagLine(t), t, smooth((t - 0.45) / 0.3) * (1 - 0.35 * smooth((t - 0.8) / 1.2)));
}

/* ---------- 主根浮起：先被往後猛扯一下，跌成單膝跪地；之後一次一次想站起來，又被拉回去 ---------- */
const KNEEL = {
    hy: -0.45, hz: 0.02, lean: 0.4, twist: -0.06, nod: 0.44, rx: -0.12, ry: 0.72, rz: 0.46, dx: 0.02, dy: -1, dz: 0.08, lx: 0.09,
    ly: 0.68, lz: 0.44, le: 0.1, lfx: 0.16, lfz: 0.33, lfa: 0.1, rfx: -0.14, rfz: -0.4, rfy: 0.13, rfa: -0.15, open: 0.24,
    raise: -0.12,
  },
  fallLine = line('root', [
    [0, { ...READY, open: 0.2 }],
    [
      0.13,
      {
        hy: -0.05, hz: -0.17, hyaw: -0.12, lean: -0.4, side: 0.08, twist: -0.24, nod: -0.34, rx: -0.6, ry: 1.36, rz: -0.02,
        dx: -0.6, dy: 0.56, dz: -0.5, lx: 0.56, ly: 1.26, lz: 0.08, lfx: 0.16, lfz: 0.3, rfx: -0.18, rfz: -0.34, open: 0.95,
        raise: 0.4, wrap: -0.3,
      },
    ],
    [
      0.36,
      {
        hy: -0.22, hz: -0.1, lean: 0.02, twist: -0.2, nod: 0.1, rx: -0.42, ry: 1.2, rz: 0.3, dx: -0.2, dy: -0.5, dz: 0.8, lx: 0.4,
        ly: 1.1, lz: 0.24, lfx: 0.17, lfz: 0.36, rfx: -0.17, rfz: -0.4, rfy: 0.06, open: 0.8, raise: 0.25,
      },
    ],
    [0.56, { ...KNEEL, hy: -0.48, lean: 0.56, nod: 0.62, ry: 0.68 }],
    [0.9, KNEEL],
  ]),
  PULL = 2.7, // 掙扎一次幾秒
  strainLine = line('strain', [
    [0, KNEEL],
    [0.5, { ...KNEEL, lean: 0.36, nod: 0.3 }],
    // 撐著劍往上頂，雙翼跟著張
    [1.2, { ...KNEEL, hy: -0.33, hz: 0.09, lean: 0.33, nod: -0.02, twist: 0.05, ry: 0.84, ly: 0.8, open: 0.62, raise: 0.22 }],
    [1.5, { ...KNEEL, hy: -0.31, hz: 0.1, lean: 0.35, nod: -0.06, twist: 0.06, ry: 0.86, ly: 0.82, open: 0.68, raise: 0.26 }],
    // 又被扯回來
    [1.68, { ...KNEEL, hy: -0.42, hz: -0.09, lean: 0.06, nod: -0.2, ry: 0.8, ly: 0.78, open: 0.85, raise: 0.1, wrap: -0.25 }],
    [1.95, { ...KNEEL, hy: -0.48, lean: 0.58, nod: 0.66, ry: 0.69, ly: 0.64, open: 0.2 }],
    [PULL, KNEEL],
  ]),
  // 主根沉回去：站起來
  riseLine = line('rise', [
    [0, KNEEL],
    [0.35, { ...KNEEL, hy: -0.26, lean: 0.36, nod: 0.1, ry: 0.88, ly: 0.82, rfy: 0.05, open: 0.4, raise: 0.1 }],
    [0.8, { ...READY, hy: -0.06, lean: 0.1, open: 0.5, raise: 0.15 }],
  ]);
export function rootPose(b) {
  const left = b.dur - b.t;
  if (left < 0.8) return riseLine(0.8 - left);
  if (b.t < 0.9) return fallLine(b.t);
  const t = (b.t - 0.9) % PULL,
    o = strainLine(t),
    // 使力的時候全身在抖
    k = smooth((t - 0.7) / 0.4) * (1 - smooth((t - 1.5) / 0.1));
  return k ? { ...o, lean: o.lean + 0.012 * sin(b.t * 47) * k, ry: o.ry + 0.006 * sin(b.t * 53) * k } : o;
}

/* ---------- 換血條 ---------- */
const CURL = {
    hy: -0.36, hz: 0.02, lean: 0.6, twist: 0, nod: 0.7, rx: -0.02, ry: 0.98, rz: 0.36, dx: 0.5, dy: -0.75, dz: 0.4, lx: 0.02,
    ly: 1.06, lz: 0.4, lfx: 0.2, lfz: 0.18, rfx: -0.2, rfz: -0.2, open: 0.3, wrap: 0.9, raise: -0.1,
  },
  BLOOM = {
    hy: 0.02, hz: -0.04, lean: -0.24, twist: -0.08, nod: -0.3, rx: -0.58, ry: 1.1, rz: -0.04, dx: -0.82, dy: -0.35, dz: -0.3,
    lx: 0.57, ly: 1.14, lz: -0.02, lfx: 0.17, lfz: 0.12, rfx: -0.18, rfz: -0.16, open: 1, wrap: -0.35, raise: 0.55,
  },
  pauses = {
    // 第二條血：蜷起來，再一口氣張開雙翼（2 秒）
    1: line('bar1', [
      [0, { ...KNEEL, hy: -0.4 }],
      [0.42, CURL],
      [0.62, { ...CURL, hy: -0.39, lean: 0.66, wrap: 1.1 }],
      [0.86, BLOOM],
      [1.02, { ...BLOOM, hy: -0.03, lean: -0.16, raise: 0.68 }],
      [1.4, { ...BLOOM, hy: -0.03, lean: -0.05, nod: -0.06, raise: 0.3, wrap: -0.1, ly: 1.02, ry: 1 }],
      [1.72, { ...READY, hy: -0.08, twist: -0.3, ry: 0.98, rx: -0.4, dx: -0.4, dy: -0.3, dz: 0.86, open: 0.8, raise: 0.15 }],
      [2, { ...READY, open: 0.62, raise: 0.05 }],
    ]),
    // 第三條血：左手伸向天上，把光握住、拉到胸口，雙翼全亮（3.2 秒，收光要 2.9 秒）
    2: line('bar2', [
      [0, { ...KNEEL, hy: -0.4, open: 0.5 }],
      [0.4, { ...CURL, hy: -0.2, lean: 0.3, nod: 0.4, wrap: 0.2, open: 0.6, lx: 0.24, ly: 1.02, lz: 0.26, rx: -0.3, ry: 0.86 }],
      [
        0.95,
        {
          hy: 0.01, lean: -0.16, side: 0.05, twist: 0.1, nod: -0.46, rx: -0.42, ry: 0.86, rz: 0.06, dx: -0.45, dy: -0.8, dz: 0.2,
          lx: 0.27, ly: 1.83, lz: 0.14, le: -0.3, lfx: 0.14, lfz: 0.1, rfx: -0.15, rfz: -0.1, open: 0.85, raise: 0.3,
        },
      ],
      [
        1.9,
        {
          hy: 0.015, lean: -0.2, side: 0.05, twist: 0.12, nod: -0.5, rx: -0.45, ry: 0.88, rz: 0.02, dx: -0.5, dy: -0.78, dz: 0.1,
          lx: 0.25, ly: 1.86, lz: 0.1, le: -0.3, lfx: 0.14, lfz: 0.1, rfx: -0.15, rfz: -0.1, open: 1, raise: 0.48,
        },
      ],
      [
        2.3,
        {
          hy: -0.16, lean: 0.24, twist: -0.12, nod: 0.34, rx: -0.36, ry: 0.94, rz: 0.2, dx: -0.3, dy: -0.8, dz: 0.45, lx: 0.07,
          ly: 1.24, lz: 0.27, lfx: 0.18, lfz: 0.2, rfx: -0.18, rfz: -0.2, open: 0.7, wrap: 0.75, raise: 0,
        },
      ],
      [2.62, { ...BLOOM, hy: -0.04, lean: -0.12, nod: -0.12, lx: 0.52, ly: 1.02, raise: 0.6 }],
      [2.9, { ...READY, hy: -0.08, twist: -0.24, ry: 0.98, dx: -0.3, dy: -0.32, dz: 0.88, open: 0.8, raise: 0.2 }],
      [3.2, { ...READY, open: 0.62, raise: 0.05 }],
    ]),
  };
export const pausePose = b => pauses[b.bar === 1 ? 1 : 2](b.t);

/* ---------- 第四階段：沒有翼、沒有主根，劍路乾淨俐落。每一招前兆都看得出要往哪裡揮 ---------- */
const sink = (q, k) => ({
    ...q,
    hy: q.hy - 0.05 * k, lean: q.lean + 0.08 * k,
    nod: (q.nod ?? 0) + 0.08 * k,
    ry: q.ry - 0.05 * k, ly: q.ly - 0.04 * k,
  }),
  LOW = {
    hy: -0.13, hyaw: -0.1, lean: 0.24, twist: -0.12, nod: 0.12, rx: -0.27, ry: 0.78, rz: 0.22, dx: -0.2, dy: -0.62, dz: 0.7,
    lx: 0.31, ly: 0.9, lz: 0.02, lfz: 0.3, rfz: -0.3,
  },
  LAST = {
    // 直劈：抬腳踏穩，劍舉過頭停住，一刀到底
    chop: line('chop', [
      [-0.9, READY],
      [-0.6, { ...OH, lean: -0.05, ry: 1.56, dz: -0.2, dy: 0.98, lfz: 0.06, lfy: 0.14 }],
      [-0.4, { ...OH, hy: -0.1, lean: -0.2, ry: 1.72, dz: -0.86, dy: 0.45, lfz: 0.34 }],
      [-0.13, { ...OH, hy: -0.13, hz: -0.1, lean: -0.3, ry: 1.76, dz: -1, dy: 0.18, lfz: 0.36 }],
      [0, CF],
      [0.05, LO],
      [0.13, sink(LO, 1.2)],
      [0.34, { ...LO, hy: -0.28, lean: 0.5 }],
      [0.62, LOW],
      [0.98, READY],
    ]),
    // 橫掃：轉腰把劍藏到右後，貼著腰掃過去
    sweep: line('sweep', [
      [-0.9, READY],
      [-0.52, { ...CR, hyaw: -0.4, twist: -0.8 }],
      [-0.14, { ...CR, hy: -0.22, hz: -0.12, hyaw: -0.6, twist: -1.02, lean: 0.18, ry: 1.02, rx: -0.57, lfz: 0.34 }],
      [0, { ...CF, hy: -0.2, ry: 1.03, lfz: 0.4 }],
      [0.055, { ...CL, hy: -0.22, ry: 1 }],
      [0.15, { ...CL, hy: -0.25, hyaw: 0.52, twist: 1.08, lean: 0.3, dz: -0.42, ry: 0.99 }],
      [0.36, { ...CL, hy: -0.2, twist: 0.9, dy: -0.18 }],
      [0.6, { ...LOW, twist: 0.36, rx: 0.04, rz: 0.4, dx: 0.6, dy: -0.6, dz: 0.5 }],
      [0.95, READY],
    ]),
    // 直刺：收劍在耳側，整個人送出去；劍停在最遠的地方，慢慢才收得回來
    thrust: line('thrust', [
      [-1, READY],
      [-0.6, { ...TC, hy: -0.16, hz: -0.1 }],
      [-0.15, { ...TC, hy: -0.3, hz: -0.22, hyaw: -0.6, twist: -0.86, lean: 0.06, rz: -0.26, lfz: 0.34 }],
      [0, TE],
      [0.07, { ...TE, hz: 0.25, lean: 0.63, rz: 0.66, lfz: 0.62 }],
      [0.55, { ...TE, hz: 0.22, lean: 0.56, dy: -0.1, nod: 0.1 }],
      [1, { ...LOW, hy: -0.2, lean: 0.34, rz: 0.42, dy: -0.5, dz: 0.85 }],
      [1.5, READY],
    ]),
  };
const SD = 0.2; // 出劍狀態多長，和規則相同
// 回傳 [姿勢, 速率]；不歸這裡管就回傳 null
export function duelPose(b) {
  const T = LAST[b.move];
  if (b.state === 'move') return [P(READY), 9];
  if (!T) return null;
  if (b.state === 'tele') return [T(b.t - b.dur), 60];
  if (b.state === 'strike') return [b.met ? rebound(T, b.t) : T(b.t), 60];
  if (b.met && ['recover', 'link'].includes(b.state)) return [{ ...P(READY), act: 1 }, b.state === 'link' ? 14 : 8];
  if (b.state === 'recover' || (b.state === 'link' && b.t < 0.1)) return [T(SD + b.t), 60];
  if (b.state === 'link') return [{ ...P(READY), act: 1 }, 14];
  return null;
}

/* ---------- 把背留給玩家：橫劍擋下竄出來的根，被撞得往後滑半步，再把它撥開 ---------- */
const WALL = {
    hy: -0.2, hz: 0.02, lean: 0.14, rx: -0.24, ry: 1.3, rz: 0.4, dx: 0.94, dy: 0.32, dz: 0.08, lx: 0.3, ly: 1.36, lz: 0.4,
    lfx: 0.24, lfz: 0.24, rfx: -0.24, rfz: -0.28,
  },
  wallLine = line('shield', [
    [0, WALL],
    [0.1, { ...WALL, hy: -0.31, hz: -0.1, lean: -0.1, nod: 0.2, ry: 1.18, rz: 0.3, ly: 1.24, lz: 0.32 }],
    [0.45, { ...WALL, hy: -0.27, hz: -0.05, lean: 0.12, ry: 1.24, ly: 1.3 }],
    [0.85, { ...WALL, hy: -0.24, lean: 0.24, ry: 1.28, rz: 0.46, ly: 1.34, lz: 0.46 }],
    [1.05, { ...CL, hy: -0.18, lean: 0.2 }],
    [1.3, { ...LOW, hy: -0.1, lean: 0.14, nod: 0, look: -0.5 }],
    [1.6, READY],
  ]);
export const shieldPose = b => wallLine(b.t);

/* ---------- 最後：回頭看主根竄過來，被撞得往前跪倒，用全身壓住它 ---------- */
const PIN = {
    hy: -0.48, hz: 0.04, lean: 0.56, nod: -0.35, rx: -0.16, ry: 0.66, rz: 0.44, dx: 0, dy: -1, dz: 0.1, lx: 0.16, ly: 0.62,
    lz: 0.44, lfx: 0.15, lfz: 0.28, rfx: -0.14, rfz: -0.38, rfy: 0.12, rfa: -0.15,
  },
  // 後半段對齊「撞上」的那一刻（pull 走到六成，見 last-act.mjs 的 HIT），所以時間用比例
  bracedLine = line('brace', [
    [0, READY],
    [
      0.3,
      {
        hy: -0.08, hyaw: 0.2, lean: 0.04, twist: 0.5, nod: -0.04, look: 0.7, rx: -0.36, ry: 0.96, rz: 0.22, dx: -0.3, dy: -0.6,
        dz: 0.6, lx: 0.44, ly: 1.02, lz: 0, lfx: 0.22, lfz: 0.18, rfx: -0.2, rfz: -0.22,
      },
    ],
    [
      0.6,
      {
        hy: -0.2, hyaw: 0.14, lean: 0.16, twist: 0.36, nod: 0.1, look: 0.4, rx: -0.34, ry: 0.98, rz: 0.3, dx: -0.2, dy: -0.8,
        dz: 0.5, lx: 0.42, ly: 1, lz: 0.12, lfx: 0.25, lfz: 0.26, rfx: -0.23, rfz: -0.3,
      },
    ],
    // 撞上：胸口被往前頂，頭往後甩
    [
      0.66,
      {
        hy: -0.16, hz: 0.16, lean: -0.34, nod: -0.42, rx: -0.56, ry: 1.16, rz: -0.12, dx: -0.55, dy: 0.2, dz: 0.6, lx: 0.55,
        ly: 1.16, lz: -0.14, lfx: 0.18, lfz: 0.4, rfx: -0.2, rfz: -0.16,
      },
    ],
    [0.82, { ...PIN, hy: -0.38, hz: 0.14, lean: 0.3, nod: -0.1, ry: 0.86, dy: -0.94, dz: 0.4, ly: 0.8, rfy: 0.05 }],
    [1, PIN],
  ]);
export const pullPose = b => bracedLine(b.t / b.dur);
// 壓住主根的十秒：身體跟著它的力氣一拱一沉，越到後面抖得越厲害
export function pinPose(b) {
  const heave = sin(b.t * 2.4 - PI / 2) * 0.5 + 0.5,
    shake = 0.4 + 0.6 * smooth(b.t / 8);
  return P({
    ...PIN, hy: PIN.hy + 0.035 * heave, lean: PIN.lean - 0.07 * heave + 0.016 * shake * sin(b.t * 41),
    nod: PIN.nod + 0.1 * (1 - heave), ry: PIN.ry + 0.03 * heave + 0.004 * shake * sin(b.t * 57), ly: PIN.ly + 0.028 * heave,
    act: 1,
  });
}
