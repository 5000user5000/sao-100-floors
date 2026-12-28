// 四招連擊的動作：終局、斷想、櫻滅、終末（層主 2026-12-25）。秒數照 rules/last-arts.mjs 的 b.art.t，每一劍的時間直接讀 config.mjs 的 strings。
// 同一串裡每劍只隔 0.1 秒多，所以相鄰兩劍的方向大約相反：這一劍收在哪一側，下一劍就從那一側起。步伐一直往前逼。
// 寫法同 arts-pose.mjs。flip 反握、stow 劍收在背後（boss/stow.mjs 照它把劍從手上移過去）。
import { P, READY, CF, CL, CR, ER, LO, OH, ready } from './arts-pose.mjs';
import { timeline } from '../../core/motion.mjs';
import { hitsOf } from '../rules/last-arts.mjs';
import { CFG } from '../rules/config.mjs';
import { PI, cos, min, sin, smooth } from '../../core/math.mjs';
import { CUTS } from './cuts.mjs';

// 終末：第幾秒抬眼。藍光、地裂與鏡頭都對齊這一刻
export const GAZED = 1;
const at = k => hitsOf(k).map(h => h.t);
// 往 deg 這個方向砍（cuts.mjs）：s 從 -1（起手那一側）走到 1（收在另一側），0 是劍在正前方。整個人跟著轉，每一劍的劍路才分得開
const cutAt = (deg, s) => {
  const a = (deg * PI) / 180,
    x = cos(a) * s,
    y = sin(a) * s,
    up = 1 - s * s;
  return {
    ...CF, hy: -0.2 - 0.07 * up + 0.04 * y, hz: 0.05 + 0.08 * up, hyaw: 0.32 * x, lean: 0.24 + 0.1 * up - 0.16 * y,
    twist: 0.9 * x, side: -0.12 * x, rx: -0.1 + 0.42 * x, ry: 1.1 + 0.46 * y, rz: 0.34 + 0.26 * up, dx: 0.96 * x, dy: 0.96 * y,
    dz: 0.12 + 0.88 * up, lx: 0.42 - 0.08 * x, ly: 1.08, lz: -0.04 - 0.24 * x,
  };
};
// 一劍一步，左右腳輪流往前逼
const step = (q, i) =>
  i % 2
    ? { ...q, lfz: -0.26, lfx: 0.13, rfz: 0.4, rfx: -0.13, rfa: -0.1, lfa: 0.4 }
    : { ...q, lfz: 0.44, lfx: 0.14, rfz: -0.34, rfx: -0.13 };
// 一串快斬：從第 i0 劍到第 i1 劍。每一劍三格：起、正前方、收
const chain = (key, T, i0, i1) => {
  const list = [];
  for (let i = i0; i <= i1; i++) {
    const deg = CUTS[key][i],
      before = i > i0 ? T[i] - T[i - 1] : 0.2,
      after = i < i1 ? T[i + 1] - T[i] : 0.2;
    list.push([T[i] - min(0.075, before * 0.42), step(cutAt(deg, -1), i)]);
    list.push([T[i], step(cutAt(deg, 0), i)]);
    list.push([T[i] + min(0.06, after * 0.4), step(cutAt(deg, 1), i)]);
  }
  return list;
};
const make = (key, list, base) =>
  timeline(
    list.map(([t, q]) => [t, P({ open: 0, ...base, ...q })]),
    key,
  );

/* ---------- 終局：劍收在左腰，整個人壓低不動；四劍一口氣，停住，第五劍從頭頂劈到底 ---------- */
const COIL = {
  hy: -0.34, hz: -0.1, hyaw: 0.42, lean: 0.42, twist: 0.86, nod: -0.2, look: -0.3, rx: 0.2, ry: 0.92, rz: 0.2, dx: 0.72,
  dy: -0.24, dz: -0.66, lx: 0.3, ly: 0.96, lz: 0.24, lfx: 0.16, lfz: -0.3, rfx: -0.16, rfz: 0.36, rfa: -0.1, lfa: 0.5,
};
const endgame = () => {
  const T = at('endgame');
  return make('endgame', [
    [0, READY],
    [0.36, COIL],
    [T[0] - 0.16, { ...COIL, hy: -0.4, lean: 0.5, twist: 1.02 }],
    ...chain('endgame', T, 0, 3),
    // 停一下：劍慢慢舉到最高，整個人拉長
    [T[3] + 0.34, { ...OH, hy: 0.02, lean: -0.1, ry: 1.66, dz: -0.3, dy: 0.95, lfz: 0.08, lfy: 0.15 }],
    [T[4] - 0.26, { ...OH, hy: 0.04, hz: -0.1, lean: -0.32, ry: 1.8, dz: -0.95, dy: 0.24, lfz: 0.34 }],
    [T[4] - 0.11, { ...OH, hy: 0, hz: -0.12, lean: -0.36, ry: 1.82, dz: -1, dy: 0.12, lfz: 0.36 }],
    [T[4], CF],
    [T[4] + 0.05, LO],
    [T[4] + 0.14, { ...LO, hy: -0.4, lean: 0.68, ry: 0.6 }],
    [T[4] + 0.6, { ...LO, hy: -0.3, lean: 0.48 }],
    [T[4] + 1, READY],
  ]);
};

/* ---------- 斷想：整個身體當軸，慢慢拉滿再掃出去；第三劍轉一整圈 ---------- */
const reverie = () => {
  const T = at('reverie'),
    far = {
      ...CR, hy: -0.24, hz: -0.14, hyaw: -0.7, lean: 0.04, twist: -1.16, look: 0.4, rx: -0.6, ry: 1.2, rz: -0.12, dx: -0.8,
      dy: 0.12, dz: -0.6, lx: 0.2, ly: 1.24, lz: 0.5, lfz: 0.36, rfz: -0.44, open: 1, raise: 0.4,
    },
    other = {
      ...CL, hy: -0.22, hz: -0.06, hyaw: 0.66, lean: 0.06, twist: 1.14, look: -0.4, rx: 0.32, ry: 1.18, rz: 0.24, dx: 0.8,
      dy: 0.12, dz: -0.6, lx: 0.52, ly: 1.12, lz: -0.3, open: 1, raise: 0.4,
    },
    wide = { ...CF, hy: -0.24, lean: 0.2, rz: 0.64 };
  return make(
    'reverie',
    [
      [0, READY],
      [0.5, { ...far, hy: -0.12, twist: -0.8 }],
      [T[0] - 0.16, far],
      [T[0], wide],
      [T[0] + 0.07, { ...CL, hy: -0.24, dx: 1, dz: 0.1 }],
      [T[0] + 0.24, { ...other, hy: -0.28 }],
      [T[1] - 0.16, other],
      [T[1], { ...wide, lfz: -0.2, rfz: 0.38 }],
      [T[1] + 0.07, { ...ER, hy: -0.24, dx: -1, dz: 0.1, lfz: -0.2, rfz: 0.38 }],
      [T[1] + 0.26, { ...far, hy: -0.3, lfz: -0.2, rfz: 0.36 }],
      // 第三劍比較晚：劍往下沉、整個人縮起來，再轉整圈
      [T[2] - 0.5, { ...far, hy: -0.4, lean: 0.36, ry: 0.9, dy: -0.3, nod: 0.3, spin: 0.35 }],
      [T[2] - 0.26, { ...far, hy: -0.42, lean: 0.4, ry: 0.88, dy: -0.32, nod: 0.3, spin: 0.42 }],
      [
        T[2] - 0.1,
        { ...far, hy: -0.2, lean: 0.2, ry: 1.05, lfx: 0.05, lfz: 0.03, rfx: -0.18, rfz: -0.2, rfy: 0.22, spin: -PI * 1.15 },
      ],
      [T[2], { ...wide, hy: -0.3, spin: -PI * 2 }],
      [T[2] + 0.07, { ...CL, hy: -0.32, dx: 1, dz: 0, spin: -PI * 2 - 0.3 }],
      [T[2] + 0.4, { ...CL, hy: -0.36, lean: 0.36, dz: -0.3, spin: -PI * 2 - 0.2 }],
      [T[2] + 0.9, { ...CL, hy: -0.24, dy: -0.3, spin: -PI * 2 }],
      [T[2] + 1.35, { ...READY, spin: -PI * 2 }],
    ],
    { open: 0.8, raise: 0.12, spin: 0 },
  );
};

/* ---------- 櫻滅：三劍、四劍一路往上挑；收劍入鞘，踏地，斜衝上去拔刀 ---------- */
// 左腰的鞘：手到鞘口，劍身往左後下方插進去
const SHEATH = {
    hy: -0.3, hz: -0.06, hyaw: 0.36, lean: 0.4, twist: 0.7, nod: -0.36, look: -0.24, rx: 0.17, ry: 0.93, rz: 0.22, dx: 0.42,
    dy: -0.56, dz: -0.72, lx: 0.2, ly: 0.9, lz: 0.12, le: 0.2, lfx: 0.16, lfz: -0.32, lfa: 0.5, rfx: -0.15, rfz: 0.34, rfa: -0.1,
  },
  FLY = { lfx: 0.1, lfy: 0.34, lfz: 0.3, lfa: 0.1, rfx: -0.12, rfy: 0.22, rfz: -0.62, rfa: -0.5, air: 1 };
// 劍立在面前，讓花一圈一圈捲上來
const UPRIGHT = {
  hy: -0.04, lean: 0.02, nod: 0.1, twist: 0.04, rx: -0.1, ry: 1.16, rz: 0.36, dx: 0.02, dy: 1, dz: 0.1, lx: 0.12, ly: 1.12,
  lz: 0.36, lfx: 0.12, lfz: 0.08, rfx: -0.13, rfz: -0.12,
};
const sakura = () => {
  const T = at('sakura'),
    m = CFG.moves.sakura,
    last = T.at(-1);
  return make('sakura', [
    [0, READY],
    [0.34, UPRIGHT],
    [T[0] - 0.36, { ...UPRIGHT, nod: -0.06 }],
    [T[0] - 0.14, { ...CR, hy: -0.32, lean: 0.36, ry: 0.78, dy: -0.5, dx: -0.7, dz: -0.4 }],
    ...chain('sakura', T, 0, 2),
    ...chain('sakura', T, 3, 6),
    // 收劍入鞘：慢慢推進去，停住
    [m.stomp - 0.4, { ...SHEATH, hy: -0.1, lean: 0.1, ry: 1.12, rz: 0.36, dx: 0.5, dy: 0.1, dz: -0.86 }],
    [m.stomp - 0.18, { ...SHEATH, rfy: 0.34, rfz: 0.24, hy: -0.12, lean: 0.24 }],
    [m.stomp, { ...SHEATH, hy: -0.46, lean: 0.56 }],
    [m.stomp + 0.12, { ...SHEATH, hy: -0.5, lean: 0.6, twist: 0.84 }],
    [last - 0.38, { ...SHEATH, hy: -0.48, lean: 0.62, twist: 0.92 }],
    [last - 0.26, { ...SHEATH, ...FLY, hy: 0, lean: 0.34, twist: 0.9 }],
    [last - 0.1, { ...SHEATH, ...FLY, hy: 0, lean: 0.12, twist: 0.86, ry: 1.02 }],
    [last, { ...CF, ...FLY, hy: 0, lean: 0.02, ry: 1.3, dy: 0.25 }],
    [last + 0.06, { ...ER, ...FLY, hy: 0, lean: -0.1, ry: 1.62, dy: 0.5, dx: -0.9 }],
    [last + 0.24, { ...ER, ...FLY, hy: 0, lean: -0.12, ry: 1.6, dy: 0.5, dx: -0.86, dz: -0.3 }],
    [last + 0.55, { ...ER, hy: -0.36, lean: 0.4, twist: -0.7, ry: 0.96, dy: -0.3, air: 0 }],
    [last + 1.1, READY],
  ]);
};

/* ---------- 終末：先靜下來，抬眼的那一刻藍光竄起；十五劍幾乎不停；飛到頭頂時劍收到背後，頭下腳上墜落，從背後拔劍劈穿地面 ---------- */
// 垂下劍、低著頭，什麼都不做：真正可怕的東西來之前是安靜的
const STILL = {
    hy: -0.01, lean: 0.05, nod: 0.46, rx: -0.33, ry: 0.8, rz: 0.05, dx: -0.14, dy: -0.97, dz: 0.14, lx: 0.27, ly: 0.78, lz: 0.03,
    lfx: 0.1, lfz: 0.05, rfx: -0.1, rfz: -0.05,
  },
  // 抬眼，劍往旁邊一振
  GAZE = {
    hy: -0.07, lean: -0.07, nod: -0.14, hyaw: -0.12, twist: -0.34, rx: -0.64, ry: 1, rz: 0.04, dx: -0.95, dy: -0.26, dz: 0.12,
    lx: 0.46, ly: 0.92, lz: -0.1, lfx: 0.24, lfz: 0.18, rfx: -0.26, rfz: -0.18,
  };
const demise = () => {
  const T = at('demise'),
    m = CFG.moves.demise,
    last = T.at(-1),
    fall = last - m.drop,
    crouch = {
      hy: -0.5, hz: -0.06, lean: 0.62, nod: -0.4, rx: -0.44, ry: 0.82, rz: -0.12, dx: -0.5, dy: -0.3, dz: -0.8, lx: 0.4, ly: 0.8,
      lz: -0.2, lfz: 0.28, rfz: -0.32,
    },
    // 手伸到右肩後面，握著背後的劍柄
    back = {
      hy: 0.02, lean: -0.1, twist: -0.3, nod: 0.3, rx: -0.2, ry: 1.66, rz: -0.14, re: 0.3, dx: 0.26, dy: 0.9, dz: -0.3, lx: 0.5,
      ly: 1.3, lz: 0.2,
    },
    // 懸在頭頂：整個人往下傾，臉對著他，一腳縮著
    hang = {
      ...back, ...FLY, lean: 0.06, nod: -0.1, twist: -0.34, lx: 0.56, ly: 1.2, lz: 0.16, lfy: 0.42, lfz: 0.2, rfy: 0.12,
      rfz: -0.34, dive: 0.78,
    },
    // 俯衝：頭朝下、腳在上面，身體拉成一直線；仰著頭盯著他，左手往前伸（層主 2026-12-25：要看到頭往下俯衝，不是下半身）
    dive = {
      ...back, hy: 0.02, lean: -0.12, nod: -1.05, twist: -0.24, rx: -0.2, ry: 1.64, rz: -0.1, lx: 0.3, ly: 1.82, lz: 0.26,
      lfx: 0.09, lfy: 0.02, lfz: -0.14, lfa: 0, rfx: -0.1, rfy: 0.2, rfz: -0.42, rfa: -0.2, air: 1, dive: 2.72,
    };
  return make('demise', [
    [0, READY],
    [0.36, STILL],
    [GAZED - 0.1, STILL],
    [GAZED + 0.06, GAZE],
    [T[0] - 0.3, { ...GAZE, lean: -0.02 }],
    [T[0] - 0.13, { ...CR, hy: -0.36, lean: 0.38, twist: -1.06 }],
    ...chain('demise', T, 0, 4),
    ...chain('demise', T, 5, 9),
    ...chain('demise', T, 10, 14),
    // 蹲到底，蹬地飛上去；劍收到背後
    [m.rise - 0.12, crouch],
    [m.rise - 0.02, { ...crouch, hy: -0.56, lean: 0.7 }],
    [m.rise + 0.14, { ...crouch, ...FLY, hy: 0.04, lean: -0.1, ry: 1.3 }],
    [m.rise + 0.55, hang],
    [fall - 0.5, { ...hang, nod: -0.2, dive: 0.92, lfy: 0.5 }],
    // 翻身，頭先往下栽，才衝下來
    [fall - 0.06, { ...dive, dive: 2.5 }],
    [fall + 0.12, dive],
    // 從背後拔劍，舉過頭頂
    [last - 0.17, { ...dive, rx: -0.14, ry: 1.86, rz: 0.1, dx: 0.1, dy: 0.5, dz: -0.86, dive: 2.6 }],
    // 劍先到，腳才落地
    [last, { ...CF, hy: -0.2, lean: 0.6, ry: 1.1, air: 0.4, dive: 0.72 }],
    [last + 0.05, { ...LO, hy: -0.44, hz: 0.1, lean: 0.74, ry: 0.56, rz: 0.52, dy: -0.95, dz: 0.4 }],
    // 半跪在坑裡，劍插在地上，好一會才拔得出來
    [
      last + 0.3,
      {
        ...LO, hy: -0.48, lean: 0.7, nod: 0.3, ry: 0.54, rz: 0.52, dx: 0, dy: -1, dz: 0.24, lx: 0.12, ly: 0.56, lz: 0.5,
        rfy: 0.12,
      },
    ],
    [
      last + 1.5,
      {
        ...LO, hy: -0.44, lean: 0.62, nod: 0.24, ry: 0.6, rz: 0.52, dx: 0, dy: -1, dz: 0.2, lx: 0.12, ly: 0.62, lz: 0.5, rfy: 0.1,
      },
    ],
    [last + 2.4, READY],
  ]);
};

const MAKE = { endgame, reverie, sakura, demise },
  LINE = {},
  made = k => (LINE[k] ??= MAKE[k]());
const TAIL = 0.24;
// 劍插在地上的時候准許插進去
const STUCK = { endgame: 0, demise: 0.26 };
export function artsPose(b) {
  const q = b.art;
  if (b.state === 'art' && q) {
    const o = made(q.k)(q.t),
      last = hitsOf(q.k).at(-1).t;
    // 起手與空檔的時候，整個人跟著殺氣微微發抖
    const tense = q.k === 'demise' && q.t > GAZED && q.t < last ? smooth((q.t - GAZED) / 0.2) : 0;
    return [
      {
        ...o,
        ry: o.ry + 0.006 * tense * sin(q.t * 61),
        stab: q.t > last ? STUCK[q.k] : undefined,
        stow: q.k === 'demise' && q.t > CFG.moves.demise.rise + 0.34 && q.t < last - 0.2,
      },
      60,
    ];
  }
  // 收勢：接著同一條時間軸往下走，不會在出完的那一刻換姿勢
  // 對手半路倒下（rules/last-arts.mjs）：從手上這一劍直接站好
  if (b.state === 'recover' && MAKE[b.move] && b.cut === b.teleId) return [{ ...ready(b.bar), act: 1 }, 8];
  if (b.state === 'recover' && MAKE[b.move])
    return [{ ...made(b.move)(hitsOf(b.move).at(-1).t + TAIL + b.t), stab: STUCK[b.move] }, 60];
  return null;
}

// 打完連擊就被隊友接手（Switch）：隊友衝到面前之前，她照樣在收招（最多等 LATE 秒）；到了才被打得往後仰，SLOW 秒內慢慢過去。
// 不這樣做的話，按下去的那一瞬間她會從半跪直接彈起來，隊友都還沒到
const LATE = 0.6,
  SLOW = 0.45,
  RATE = 11;
export const relayed = b => b.state === 'stagger' && b.relay?.id === b.teleId;
export function relayPose(b, stance) {
  const at = min(b.relay.at ?? LATE, LATE);
  if (b.t <= at) return artsPose({ ...b, state: 'recover', t: b.relay.t + b.t });
  const [o, rate] = stance({ ...b, t: b.t - at, dur: b.dur - at });
  return b.t < at + SLOW ? [{ ...o, blend: RATE }, min(rate, RATE)] : [o, rate];
}
