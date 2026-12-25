// 聖誕點燈的時間表、雪橇的路線、煙火的節目。只有數字，沒有依賴 three，Node 測試直接讀。
//   先寫「聖夜」兩個字，字化掉之後燈才由下往上亮（字會擋住樹）→ 星星點亮，音樂開始 → 雪橇從西北方飛來，繞樹一圈，掛著花瓣傘的禮物落下 → 往東北離開 → 煙火
import { atan2, cos, hypot, lehmer, max, min, mix, PI, sin } from '../core/math.mjs';

// 樹：廣場北緣，轉移門的正後方。標題畫面從門洞裡就看得到整棵樹。r 是擋路的半徑
export const TREE = { x: 0, z: 296, tall: 14, r: 3.1 };
// 配樂〈平安夜〉（sounds/carol.json）：第幾秒開始、每分鐘幾拍。煙火照小節排：第 14 小節寫字，第 44 小節最高的那個音是最後一發
export const SONG = { at: 5.9, bpm: 104, bars: 48 };
export const bar = n => SONG.at + ((n - 1) * 3 * 60) / SONG.bpm;
export const SHOW = {
  // 大字從寫到化掉幾秒
  title: 3.4,
  lights: [2.7, 5.6], // 燈由最下面亮到樹頂
  star: 5.75,
  sleigh: 7.2, // 雪橇出發。路線上每一點的時間從這裡算
  // 煙火從這裡開始算
  fire: bar(14), end: bar(SONG.bars + 1) + 1.5,
  rest: 200, // 放完之後隔幾秒自己再放一次
};

/* ---------- 雪橇的路線 ---------- */
// [第幾秒, 東, 高, 南]。繞樹那一圈放慢，前後加快。從樹前面經過時要低：高過 11 公尺，直拿的手機就看不到
export const ROUTE = [
  [-1.5, -210, 84, 60],
  [0, -150, 66, 130],
  [3, -84, 44, 204],
  [6, -34, 27.5, 258],
  [8.4, 0, 20, 277],
  [10.4, 17, 14.6, 286.5],
  [12.3, 15.5, 10.6, 298.5],
  [14.3, 1.5, 9.3, 302.5],
  [16.2, -13, 10.8, 299.5],
  [18, -20, 15.4, 286],
  [20.2, -6, 24, 267],
  [22.6, 34, 38, 236],
  [25.6, 98, 58, 172],
  [28, 164, 80, 96],
  [29.5, 206, 94, 50],
];
export const FLIGHT = ROUTE.at(-2)[0];
// 三次曲線，經過每一點，速度連續
function spline(t) {
  let i = 1;
  while (i < ROUTE.length - 3 && t > ROUTE[i + 1][0]) i++;
  const [a, b, c, d] = [ROUTE[i - 1], ROUTE[i], ROUTE[i + 1], ROUTE[i + 2]],
    h = c[0] - b[0],
    k = (t - b[0]) / h,
    k2 = k * k,
    k3 = k2 * k;
  return [1, 2, 3].map(j => {
    const m0 = ((c[j] - a[j]) / (c[0] - a[0])) * h,
      m1 = ((d[j] - b[j]) / (d[0] - b[0])) * h;
    return (2 * k3 - 3 * k2 + 1) * b[j] + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * c[j] + (k3 - k2) * m1;
  });
}
// 照走過的長度存一份：鹿在雪橇前面固定幾公尺，轉彎時才會一隻跟著一隻，不會整隊像一塊板子
const STEP = 1 / 30,
  PATH = [];
for (let t = 0, s = 0, last = null; t <= FLIGHT + 1; t += STEP) {
  const p = spline(t);
  if (last) s += hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
  PATH.push([s, ...p]);
  last = p;
}
const alongAt = s => {
  let lo = 0,
    hi = PATH.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (PATH[m][0] > s) hi = m;
    else lo = m;
  }
  const [a, b] = [PATH[lo], PATH[hi]],
    k = (s - a[0]) / (b[0] - a[0] || 1);
  return [1, 2, 3].map(j => mix(a[j], b[j], k));
};
// 出發後第 t 秒，隊伍裡前面 ahead 公尺的那一位在哪裡、朝哪裡、身體側傾多少
export function flightAt(t, ahead = 0) {
  const i = min(PATH.length - 1, max(0, t / STEP)),
    a = PATH[Math.floor(i)],
    b = PATH[Math.ceil(i)],
    s = mix(a[0], b[0], i % 1) + ahead,
    [x, y, z] = alongAt(s),
    f = alongAt(s + 0.8),
    g = alongAt(s - 0.8),
    far = alongAt(s + 3),
    yaw = atan2(f[0] - g[0], f[2] - g[2]),
    turn = atan2(sin(atan2(far[0] - x, far[2] - z) - yaw), cos(atan2(far[0] - x, far[2] - z) - yaw)),
    pitch = atan2(f[1] - g[1], hypot(f[0] - g[0], f[2] - g[2]));
  return { x, y, z, yaw, pitch, bank: max(-0.5, min(0.5, -turn * 2.4)) };
}

/* ---------- 禮物 ---------- */
// 繞樹時一件一件放下來。at：出發後第幾秒放手；落在樹腳外一圈，不擋住往北的路
export const GIFTS = [12.4, 13, 13.7, 14.4, 15.1, 15.8, 16.4].map((at, i) => {
  const a = PI * (-0.42 + 0.14 * i),
    r = 5 + (i % 2) * 0.9;
  return { at, x: TREE.x + sin(a) * r, z: TREE.z + cos(a) * r, spin: i * 1.7, wrap: i % 4, size: 0.46 + 0.1 * ((i * 5) % 4) };
});
export const FALL = 5.2; // 一件飄幾秒才落地

/* ---------- 煙火 ---------- */
// 用共用天空的煙火（docs/shared/sky/sky-fireworks.js），節目自己排：[形狀, 配色]，都是它原本就有的名字
const KINDS = [
    ['blossom', 'pink to cyan'],
    ['chrysanthemum', 'silver to blue'],
    ['pistil', 'blue to pink'],
    ['snowflake', 'silver'],
    ['peony', 'violet to cyan'],
    ['willow', 'gold'],
    ['blossom', 'blue to pink'],
    ['double break', 'cyan to orange'],
    ['star', 'gold'],
    ['falling leaves', 'pink to cyan'],
  ],
  GAP = 0.42; // 兩發至少隔幾秒：一秒內不超過三次閃光
// 每一發：第幾秒綻開（從煙火開始算）、方位（0 是正北）、仰角、半徑（度）、形狀與配色。words：寫字的那幾秒，旁邊不放
export function programme({ seed = 93, wide = false } = {}) {
  const rnd = lehmer(seed),
    out = [],
    last = bar(44) - SHOW.fire,
    // 橫的螢幕上下比較窄，整場放低 6 度才不會切掉上半朵
    drop = wide ? 6 : 0;
  let side = 1;
  // 直拿的手機左右只看得到 21 度，所以大多放在正前方；每五發有一發放到更旁邊，轉頭也看得到。
  // 仰角 24 度以上才高過屋頂。字亮著的時候（前 4 秒）只在兩側放小的
  for (let t = 1.1, i = 0; t < last - 7; i++) {
    const words = t < 4,
      aside = i % 5 === 4;
    side = -side;
    out.push({
      t,
      az: side * (words ? 27 + rnd() * 12 : aside ? 32 + rnd() * 100 : 4 + rnd() * 14),
      el: words ? 20 + rnd() * 5 : 24 + rnd() * 9,
      r: words ? 7 : 9 + rnd() * 4.5,
      kind: KINDS[i % KINDS.length],
    });
    t += max(GAP, (words ? 1 : 0.55) + rnd() * 0.8);
  }
  // 收尾：左右輪流越來越快，最後正中央一朵最大的櫻花
  for (let i = 0; i < 9; i++)
    out.push({
      t: last - 6 + i * 0.52,
      az: (i % 2 ? 1 : -1) * (4 + ((i * 7) % 20)),
      el: 25 + ((i * 5) % 9),
      r: 11.5 + (i % 3) * 1.6,
      kind: KINDS[[1, 4, 0, 2, 5, 6, 1, 0, 4][i]],
    });
  // 最後：金色的垂柳鋪滿天，正中央再開一朵櫻花
  out.push({ t: last - 0.45, az: 0, el: 31, r: 17, kind: ['willow', 'gold'], big: true });
  out.push({ t: last, az: 0, el: 30, r: 12, kind: ['blossom', 'pink to cyan'], big: true });
  return out.map(f => ({ ...f, el: f.el - drop }));
}
export const WORDS = ['MERRY', 'XMAS'];
