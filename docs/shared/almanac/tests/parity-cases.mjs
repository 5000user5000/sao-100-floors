// 跨環境一致性的題目：一批固定的輸入，算出結果，濃縮成指紋。
// 瀏覽器（browser-check.html）和 Node（parity.test.mjs）共用這個檔案，兩邊算出來的指紋要一樣。
//
// 題目都是固定的：不讀現在的時間、不用亂數，只靠毫秒數和整數運算產生輸入。
// 指紋用自己寫的 FNV-1a（32 位元），只用 charCodeAt 和 Math.imul，
// 不依賴瀏覽器或 Node 才有的功能。結果先轉成 JSON 字串再算指紋；
// JSON 的數字寫法是語言規定的，不同引擎一樣。
import * as weather from '../weather.js';
import * as calendar from '../calendar.js';
import * as lunar from '../lunar-table.js';

const H = 3600000;
const DAY = 24 * H;
const SAMPLE_LENGTH = 200;
// 塔內時間（UTC+9）的某一刻
const jst = (y, m, d, h = 0, min = 0) => Date.UTC(y, m - 1, d, h, min) - 9 * H;

/** FNV-1a 32 位元，回傳 8 位小寫十六進位。字串照 UTF-16 單位逐個算。 */
export function fnv1a32(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// ─── 各組題目：每組回傳 { items, count }，items 是會被轉成 JSON 的結果 ─────────────

// 季節和氣候：2026～2040 年每年 24 個時刻。
// 14 個平均散在一年裡，10 個貼著五個換季的節氣（立春、芒種、小暑、立秋、立冬）前後，
// 因為換季是最容易受浮點誤差影響的地方。
const SEASON_EDGES = [[2, 4], [6, 6], [7, 7], [8, 7], [11, 7]];
function seasonClimate(api) {
  const items = [];
  for (let year = 2026; year <= 2040; year++) {
    const moments = [];
    for (let i = 0; i < 14; i++) moments.push(jst(year, 1, 1) + i * 26 * DAY + i * 7919000 + 3 * H);
    for (const [m, d] of SEASON_EDGES) {
      moments.push(jst(year, m, d - 1, 3, 17));
      moments.push(jst(year, m, d + 1, 21, 41));
    }
    for (const ms of moments) items.push([ms, api.seasonAt(ms), api.climateAt(ms)]);
  }
  return { items, count: items.length };
}

// 晴雨段落：三個層號、五個季節各取三天
const FLOORS = [1, 22, 80];
const TOWER_SEED = 20221106;
const SPELL_DAYS = [[2027, 3, 20], [2027, 6, 20], [2027, 7, 20], [2027, 10, 10], [2027, 12, 20]];
function spells(api) {
  const items = [];
  for (const floor of FLOORS) {
    const seed = api.seedFor(TOWER_SEED, floor);
    for (const [y, m, d] of SPELL_DAYS) {
      const from = jst(y, m, d);
      items.push([floor, from, api.weatherSpells(from, from + 3 * DAY, api.climateAt, seed)]);
    }
  }
  return { items, count: items.reduce((n, x) => n + x[2].length, 0) };
}

// 某一刻的天氣：固定的 500 個時刻，三個層輪流
function weatherAtMoments(api) {
  const items = [];
  const seeds = FLOORS.map((f) => api.seedFor(TOWER_SEED, f));
  for (let i = 0; i < 500; i++) {
    const ms = jst(2026, 1, 1) + i * (17 * H + 13 * 60000 + 7000) + i * 331;
    items.push([ms, api.weatherAt(ms, api.climateAt, seeds[i % seeds.length])]);
  }
  return { items, count: items.length };
}

// 閃電：用一組固定的、幾乎都是雷雨的氣候，加上真正的盛夏（雷雨多的季節）
const STORMY = { wetShare: 0.9, wetMinutes: [30, 90], stormShare: 1 };
function lightning(api) {
  const items = [];
  for (const floor of FLOORS) {
    const seed = api.seedFor(TOWER_SEED, floor);
    const from = jst(2027, 5, 1);
    items.push(['stormy', floor, from, api.lightningBetween(from, from + 2 * DAY, STORMY, seed)]);
    const summer = jst(2027, 7, 20);
    items.push(['summer', floor, summer, api.lightningBetween(summer, summer + 5 * DAY, api.climateAt, seed)]);
  }
  return { items, count: items.reduce((n, x) => n + x[3].length, 0) };
}

// 節日：2026～2040 年，每年從 1 月 1 日到下一年 1 月 1 日
function holidays(api) {
  const items = [];
  for (let year = 2026; year <= 2040; year++) {
    items.push([year, api.holidaysBetween(jst(year, 1, 1), jst(year + 1, 1, 1))]);
  }
  return { items, count: items.reduce((n, x) => n + x[1].length, 0) };
}

// 農曆：2026～2040 年每個國曆月的 1 日和 15 日（塔的 0 時）
function lunarDates(api) {
  const items = [];
  for (let year = 2026; year <= 2040; year++) {
    for (let month = 1; month <= 12; month++) {
      for (const day of [1, 15]) {
        const ms = jst(year, month, day);
        items.push([ms, api.lunarDateOf(ms)]);
      }
    }
  }
  return { items, count: items.length };
}

const GROUPS = [
  ['season-climate', seasonClimate],
  ['spells', spells],
  ['weather-at', weatherAtMoments],
  ['lightning', lightning],
  ['holidays', holidays],
  ['lunar', lunarDates],
];

/**
 * 跑全部題目。
 * 回傳 `{ groups: [{ name, digest, sample, count }], digest }`：每組一個指紋，全部合起來再一個。
 * `count` 是那一組算出幾筆結果；`sample` 是結果文字的前 200 個字，指紋不符時可以用肉眼比。
 * `overrides` 可以換掉某個計算函式（測試用，確認指紋真的有在比）。
 */
export function runCases(overrides = {}) {
  const api = { ...weather, ...calendar, ...lunar, ...overrides };
  const groups = GROUPS.map(([name, run]) => {
    const { items, count } = run(api);
    const text = JSON.stringify(items);
    return { name, digest: fnv1a32(text), sample: text.slice(0, SAMPLE_LENGTH), count };
  });
  const digest = fnv1a32(groups.map((g) => `${g.name}:${g.digest}`).join(';'));
  return { groups, digest };
}
