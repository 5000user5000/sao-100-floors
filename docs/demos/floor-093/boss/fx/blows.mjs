// 她每一招落下時的樣子，一招一列（層主 2026-12-23：除了十三劍，其他招看起來都不沉重；2026-12-25：其他技能的特效和動作也要優化）。
// 這裡只有資料，怎麼播在 weight.mjs。改完跑 tests/blows.test.mjs，並用 tools/lab/moves-look.mjs 看手機直拿的樣子。
import { PI } from '../../core/math.mjs';

export const TEAL = '#7df0e0',
  PALE = '#ffe9ee',
  WARM = '#ffb8a8',
  PINK = '#ffc4d4';
const DOWN = { tilt: 1.12, dir: -1, half: 1.35, reach: 2.7, inner: 0.24 }; // 直劈：從上往下，弧的大小就是手臂加劍長。稍微傾斜，從玩家背後才看得到弧面

// 一招一列，沒寫的就是沒有。長度是公尺。連斬的每一劍各自一列
//   cut 弧光：tilt 傾斜、dir 1 從她的右邊揮到左邊（-1 反過來）、half 一半的角度、reach 多遠（沒寫就用招式的 reach）
//   thrust 突刺的光：run 是走位的招，從出發點畫到終點
//   scar 劍痕：[多長, 多寬, 其他]，平行於畫面，手機直拿也看得到整道（貼著地的橫斬從玩家背後看只剩一條線）。方向照 cut 的 tilt 與 dir 算；
//     lane 是沿著她衝過來的那條線，用鏡頭換算成畫面上的角度與長度，這時第一個數字是那條線的幾倍長；也可以自己寫 deg
//     連斬的劍痕會疊起來，最後一劍才一起碎：霜華三疊疊成霜花，散華疊成五瓣花（層主 2026-12-25：其他技能的特效和動作也要優化）
//   slab 石板裂成大塊：[多大, 往前拉長幾倍, 離她多遠]。被彈開時改裂在接劍的人腳下，小一號：力道還是有人扛下來
//   wave 貼著地滾出去的震波：[多遠, 多高, 掀起多少石塊]；arcs 一道道往前推的風痕：每一道離她多遠；burst 花整個炸開，飛多遠（1 是櫻滅那麼大）
//   crack 小的地裂：[多大, 往前拉長幾倍, 離她多遠]；dust 霜塵、stone 石屑、frost 碎霜：[散多遠, 離她多遠]
//   veil 極光：[[多遠, 多高, 晚幾秒, 多亮], …]，沿著劍掃過的弧立起來。第三階段的重招沒寫也會有一片
//   wind 劍壓：[推開花瓣幾公尺, 往兩側多寬]；sag 鏡頭往下沉幾公尺；stop 頓住幾秒；step 落劍前幾秒踏下重步；launch 出劍前幾秒蹬地衝出去
//   sound：[名稱, 音量, 速度]
export const WEIGHT = {
  // 第一階段
  refuse: {
    cut: { tilt: 0.14, dir: -1, half: 1.75 }, scar: [8, 0.34], frost: [4, 0, 1.7], dust: [2.6, 1.6], wind: [1.2, 1.75], sag: 0.05,
    step: 0.3,
    sound: [
      ['heavy', 0.85, 1],
      ['frost', 0.4, 1],
    ],
  },
  wing: { lane: true, arcs: [2.6, 4.6, 6.8], wave: [7, 1.1, 0.35], wind: [2.6, 0.5], sag: 0.09, sound: [['heavy', 0.9, 0.72]] },
  salute: {
    cut: DOWN, scar: [9, 0.42], slab: [3.8, 1.25, 1.5], wave: [5, 0.8, 0.4], dust: [3.2, 2.1], stone: [2.6, 1.9, 1.1],
    wind: [1.5, 0.9], sag: 0.14, stop: 0.07, step: 0.36,
    sound: [
      ['slab', 1, 1],
      ['heavy', 0.7, 0.85],
    ],
  },
  triple: {
    cut: { tilt: -0.52, dir: 1, half: 1.4 }, scar: [7, 0.3], frost: [3, 0, 1.4], wind: [0.7, 1.4], sag: 0.03, step: 0.24,
    sound: [
      ['heavy', 0.55, 1.25],
      ['flit', 0.5, 0.95],
    ],
  },
  triple2: {
    cut: { tilt: 0.52, dir: -1, half: 1.4 }, scar: [7, 0.3], frost: [3, 0, 1.4], wind: [0.7, 1.4], sag: 0.03,
    sound: [
      ['heavy', 0.55, 1.32],
      ['flit', 0.5, 1.06],
    ],
  },
  triple3: {
    cut: DOWN, scar: [8, 0.4, { deg: 270 }], slab: [3.4, 1.25, 1.5], frost: [5, 1.4, PI], dust: [3, 2.1], stone: [2.4, 1.9, 1],
    wind: [1.4, 0.8], sag: 0.12, stop: 0.06, step: 0.34,
    sound: [
      ['slab', 0.95, 1.05],
      ['heavy', 0.6, 0.9],
    ],
  },
  spin: {
    cut: { tilt: 0.1, dir: -1, half: PI, inner: 0.42 }, scar: [9, 0.34, { bend: 0.5 }], wave: [5.5, 0.9, 0.3], dust: [3.7, 0],
    frost: [4.4, 0, PI], wind: [1.5, PI], sag: 0.06, step: 0.2,
    sound: [
      ['heavy', 0.9, 0.95],
      ['frost', 0.4, 0.9],
    ],
  },
  rush: {
    thrust: { width: 0.6, run: true }, scar: [1.2, 0.24, { lane: true }], slab: [2.6, 1.5, 0.8], frost: [3, 0, 0.8],
    dust: [2.2, 1.3], wind: [1.5, 0.55], sag: 0.08, stop: 0.03, launch: 0.1,
    sound: [
      ['slab', 0.5, 1.25],
      ['flit', 0.6, 0.8],
    ],
  },
  riposte: {
    cut: { tilt: -0.3, dir: 1, half: 1.65, reach: 3.5 }, scar: [10, 0.46], slab: [4, 1, 1.3], wave: [5.5, 0.9, 0.4],
    dust: [3, 1.8], stone: [2.4, 1.7, 1.3], frost: [4, 0, 1.6], wind: [1.8, 1.6], sag: 0.15, stop: 0.08, step: 0.3, color: WARM,
    sound: [
      ['slab', 0.95, 0.95],
      ['heavy', 0.9, 0.85],
    ],
  },
  // 第二階段
  petal: {
    cut: { half: 1.5, reach: 3.8 }, scar: [9, 0.36], frost: [3.6, 0, 1.2], dust: [2.4, 1.5], wind: [1.3, 1.2], sag: 0.07,
    stop: 0.04, color: PINK, sound: [['heavy', 0.8, 1.05]],
  },
  dash: {
    thrust: { width: 0.85, run: true }, scar: [1.15, 0.3, { lane: true }], arcs: [1.6, 3.4], dust: [2.6, 0.6], frost: [2.6, 0, 1],
    wind: [2, 0.5], sag: 0.1, launch: 0.12,
    sound: [
      ['slab', 0.55, 1.2],
      ['flit', 0.6, 0.75],
    ],
  },
  roots: {
    slab: [6.5, 1, 0.5], wave: [8, 1.3, 0.9], dust: [4.6, 0], stone: [4.2, 0, PI], wind: [1.8, PI], sag: 0.18, stop: 0.06,
    sound: [
      ['slab', 1, 0.82],
      ['boom', 0.4, 1.5],
    ],
  },
  echo: {
    cut: { tilt: -0.75, dir: 1, half: 1.3, reach: 3.2 }, scar: [8, 0.36], slab: [3, 1.1, 1.5], dust: [2.4, 1.7], wind: [1.2, 1.2],
    sag: 0.08, stop: 0.04,
    sound: [
      ['heavy', 0.9, 0.95],
      ['slab', 0.45, 1.2],
    ],
  },
  flurry: {
    cut: { tilt: -0.31, dir: 1, half: 1.25 }, scar: [6.4, 0.26], frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.025, step: 0.24,
    sound: [
      ['heavy', 0.5, 1.35],
      ['flit', 0.5, 0.95],
    ],
  },
  flurry2: {
    cut: { tilt: 0.31, dir: -1, half: 1.25 }, scar: [6.4, 0.26], frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.025,
    sound: [
      ['heavy', 0.5, 1.42],
      ['flit', 0.5, 1.03],
    ],
  },
  flurry3: {
    cut: { tilt: 0.94, dir: 1, half: 1.25 }, scar: [6.4, 0.26], frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.02,
    sound: [
      ['heavy', 0.5, 1.5],
      ['flit', 0.5, 1.11],
    ],
  },
  flurry4: {
    cut: { tilt: -0.94, dir: 1, half: 1.25 }, scar: [6.4, 0.26], frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.03,
    sound: [
      ['heavy', 0.5, 1.36],
      ['flit', 0.5, 1.19],
    ],
  },
  flurry5: {
    thrust: { width: 0.8 }, scar: [8, 0.36, { deg: 90 }], slab: [3.2, 1.5, 1.6], burst: 0.5, dust: [2.8, 2.2],
    stone: [2.4, 2, 0.8], wind: [2, 0.5], sag: 0.15, stop: 0.08, step: 0.34, color: WARM,
    sound: [
      ['slab', 1, 1],
      ['heavy', 0.8, 0.8],
    ],
  },
  fall: {
    cut: DOWN, scar: [12, 0.5, { deg: 270 }], slab: [7, 1, 0], wave: [9, 1.5, 0.9], burst: 0.7, dust: [4.8, 1.25],
    stone: [3.8, 1.25, PI], frost: [4.6, 1.25, PI], wind: [2.6, PI], sag: 0.24, stop: 0.1,
    sound: [
      ['slab', 1, 0.74],
      ['heavy', 0.7, 0.7],
    ],
  },
  cross: {
    cut: { tilt: 0.1, dir: 1, half: 1.1, reach: 3 }, thrust: { width: 0.7, run: true }, scar: [1.2, 0.32, { lane: true }],
    frost: [3, 0, 1], wind: [1.3, 0.5], sag: 0.06, launch: 0.1,
    sound: [
      ['heavy', 0.8, 1.15],
      ['slab', 0.35, 1.4],
    ],
  },
  cross2: {
    cut: { tilt: -0.1, dir: -1, half: 1.1, reach: 3 }, thrust: { width: 0.7, run: true }, scar: [1.2, 0.36, { lane: true }],
    slab: [3.4, 1, 0.4], frost: [4.4, 0, PI], wind: [1.3, 0.5], sag: 0.1, launch: 0.1,
    sound: [
      ['heavy', 0.9, 1.05],
      ['slab', 0.4, 1.3],
    ],
  },
  // 第三階段
  shadow: {
    cut: { tilt: -0.62, dir: 1, half: 1.4, reach: 3.4 }, scar: [13, 0.5, { stay: 0.6 }], slab: [4, 1.1, 1.6], dust: [2.8, 1.8],
    stone: [2.2, 1.8, 1], wind: [1.7, 1.4], sag: 0.13, stop: 0.07,
    sound: [
      ['slab', 0.8, 1],
      ['heavy', 1, 0.85],
    ],
  },
  embrace: { ring: true, sag: 0.05 },
  aurora: {
    cut: { tilt: -0.1, dir: 1, half: 1.31, reach: 5 },
    veil: [
      [2.3, 2.6, 0, 0.75],
      [5, 1.7, 0.07, 0.5],
      [8.4, 4.6, 0.16, 0.6],
    ],
    scar: [18, 0.7, { stay: 0.7 }], slab: [8, 1.3, 1.4], wave: [13, 2, 1.1], dust: [5.4, 3], stone: [4.4, 2, 1.2],
    frost: [7, 0, 1.3], wind: [3.2, 1.35], sag: 0.28, stop: 0.12, step: 0.5,
    sound: [
      ['slab', 1, 0.66],
      ['heavy', 1, 0.6],
    ],
  },
  // 第四階段（十三劍之後）
  chop: {
    cut: DOWN, scar: [9, 0.4], slab: [3.6, 1.3, 1.5], dust: [2.6, 2], stone: [2.2, 1.8, 1], wind: [1.2, 0.8], sag: 0.12,
    stop: 0.05, step: 0.22,
    sound: [
      ['slab', 0.85, 1.1],
      ['flit', 0.55, 0.85],
    ],
  },
  sweep: {
    cut: { tilt: 0.14, dir: 1, half: 1.83 }, scar: [11, 0.38], frost: [3.8, 0, 1.8], dust: [2.4, 1.5], wind: [1.2, 1.8],
    sag: 0.07, step: 0.22,
    sound: [
      ['heavy', 0.85, 1],
      ['flit', 0.55, 0.9],
    ],
  },
  thrust: {
    thrust: { width: 0.55 }, scar: [1.3, 0.26, { lane: true }], slab: [2.8, 1.7, 2], dust: [2.2, 2.4], wind: [1.6, 0.45],
    sag: 0.1, stop: 0.04, step: 0.26,
    sound: [
      ['slab', 0.6, 1.2],
      ['heavy', 0.6, 1],
    ],
  },
};

// 弧光在畫面上是往幾度砍：0 是往她的左手邊，90 是往上
export const angleOf = ({ tilt = 0, dir = 1 } = {}) => (tilt * 180) / PI + (dir < 0 ? 180 : 0);
