// 節日日曆：節日表的格式、檢查和查詢。純函式，不畫任何東西，不依賴 three.js。
//
// 全塔照塔內時間（UTC+9）過節，所有玩家同一時刻看到同一個節日，和玩家所在的時區無關。
// 「這一刻屬於哪一天」一律透過 `dayOf` 取得，預設是 `towerDay`；`dayOf` 做成可以換的，
// 給測試和之後需要時用，節日的計算裡沒有把塔內時間寫死。
//
// `dayOf(ms)` 要回傳那一刻所在那一天的 0 時（毫秒）。用到的限制：
// 這一天的 0 時，所屬時區的 UTC 時差要在 −11 到 +12 小時之間（塔內時間是 +9）；
// UTC−12 以下、UTC+12 以上會差一天，不支援。
// 因為「這一天是幾月幾日」是拿 0 時加半天、再取 UTC 的日期得到的。

import { jstMidnight, sunEclipticLonDeg } from '../sky/sky-core.js';
import { lunarToDayMs, lunarNewYearMs, LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR } from './lunar-table.js';
import { WEATHER_KINDS } from './cycle.js';

const H_MS = 3600000;
const DAY_MS = 24 * H_MS;
const HALF_DAY_MS = DAY_MS / 2;

const DATE_KEYS = ['solar', 'lunar', 'term', 'lunarEve'];

// ─── 預設節日表 ────────────────────────────────────────────────────────────────

const deepFreeze = (v) => {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) deepFreeze(v[k]);
  }
  return v;
};

// 預設節日的長度用同一條規則：從節日當天的塔內 0 時開始，到節日最後一天的隔天 24 時結束，只往後加一天，
// 不往前加。理由：塔內時間（UTC+9）比歐美早，最晚的時區 UTC−12 的「當天」要到塔內隔天 21 時才過完，
// 延到隔天 24 時，UTC−12 到 UTC+9 的玩家在當地過節日那幾天的整天都涵蓋到了。
// UTC+10 到 UTC+14 的地方，當地節日當天最前面幾個小時（1～5 小時）不在範圍內，這是已知而且接受的取捨。
//
// 資料裡把「節日本身」和「多延的那一天」分開記：
//   days       節日本身有幾天（預設 1）；
//   afterDays  最後一天後面多延幾天（預設 0，預設節日表都寫 1）。
// 回傳的每一筆有 startMs、coreEndMs（節日本身結束）和 endMs（整段結束，含多延的）。
// 之後的活動（例如倒數）要看「節日本身」，就用 startMs 到 coreEndMs。
// 跨年倒數的煙火是塔內 1/1 0 時那一瞬間的事，不跟著延長；現在只有標籤，沒有對應的事件。
//
// 還沒定案的值，先留空，不自己發明欄位：
// - 七夕的銀河加亮：等畫面的格式定案，sky 先是 null。
// - 萬聖節的 climate 只有「濕 0.4、其中雷雨 0.6」，沒有給每段濕的長度，
//   這裡沿用排程預設的 6～25 分鐘。
// - tags 只有中秋和聖誕有給，其餘是依節日性質先填的；效果由各系統依 id 或 tags 自己決定。
export const DEFAULT_HOLIDAYS = deepFreeze([
  {
    id: 'new-year',
    name: { zh: '跨年、元旦', en: 'New Year' },
    date: { solar: [12, 31] },
    days: 2,
    afterDays: 1,
    weather: { kind: 'clear' },
    sky: null,
    priority: 0,
    tags: ['countdown', 'fireworks'],
  },
  {
    id: 'lunar-new-year',
    name: { zh: '除夕、春節', en: 'Lunar New Year' },
    date: { lunarEve: true },
    days: 2,
    afterDays: 1,
    weather: { kind: 'clear' },
    sky: null,
    priority: 0,
    tags: ['fireworks'],
  },
  {
    id: 'qingming',
    name: { zh: '清明', en: 'Qingming' },
    date: { term: 15 },
    days: 2,
    afterDays: 1,
    weather: { kind: 'rain', intensity: 0.3, visibilityM: 300 },
    sky: null,
    priority: 0,
    tags: ['rain'],
  },
  {
    id: 'april-fools',
    name: { zh: '愚人節', en: "April Fools' Day" },
    date: { solar: [4, 1] },
    afterDays: 1,
    shuffle: { everyS: 120, fadeS: 10 },
    sky: null,
    priority: 0,
    tags: ['prank'],
  },
  {
    id: 'dragon-boat',
    name: { zh: '端午', en: 'Dragon Boat' },
    date: { lunar: [5, 5] },
    afterDays: 1,
    climate: { wetShare: 0.6, wetMinutes: [30, 120], stormShare: 0.3 },
    sky: null,
    priority: 0,
    tags: ['rain'],
  },
  {
    id: 'qixi',
    name: { zh: '七夕', en: 'Qixi' },
    date: { lunar: [7, 7] },
    afterDays: 1,
    weather: { kind: 'clear' },
    sky: null,
    priority: 0,
    tags: ['night', 'stars'],
  },
  {
    id: 'mid-autumn',
    name: { zh: '中秋', en: 'Mid-Autumn' },
    date: { lunar: [8, 15] },
    afterDays: 1,
    weather: { kind: 'clear' },
    sky: { moonTint: 0xffe2b0 },
    priority: 0,
    tags: ['night', 'moon'],
  },
  {
    id: 'halloween',
    name: { zh: '萬聖節', en: 'Halloween' },
    date: { solar: [10, 31] },
    afterDays: 1,
    // 血月（月全食）配雷雨：雨雲會遮住月亮，所以氣候裡要留放晴的時段（有測試守著）
    climate: { wetShare: 0.4, wetMinutes: [6, 25], stormShare: 0.6 },
    sky: { moonTint: 0x8b1a1a },
    priority: 0,
    tags: ['night', 'spooky'],
  },
  {
    id: 'christmas',
    name: { zh: '聖誕', en: 'Christmas' },
    date: { solar: [12, 24] },
    days: 2,
    afterDays: 1,
    weather: { kind: 'snow', intensity: 0.6 },
    sky: null,
    priority: 0,
    tags: ['snow'],
  },
]);

// ─── 塔的日子 ──────────────────────────────────────────────────────────────────

/** 那一刻所在的塔的日子 0 時（塔內時間 UTC+9）的毫秒數。 */
export function towerDay(ms) {
  return jstMidnight(ms);
}

// ─── 檢查 ──────────────────────────────────────────────────────────────────────

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isMonthDay = (v, maxDay) => Array.isArray(v) && v.length === 2
  && Number.isInteger(v[0]) && v[0] >= 1 && v[0] <= 12
  && Number.isInteger(v[1]) && v[1] >= 1 && v[1] <= maxDay(v[0]);
// 國曆用閏年的二月（29 天）當上限；沒有閏日的年份遇到 2/29 就當作那年沒有這個節日
const SOLAR_MAX = (m) => new Date(Date.UTC(2000, m, 0)).getUTCDate();
const LUNAR_MAX = () => 30;

function checkDate(date, fail) {
  if (!isObj(date)) fail('date 要是物件，例如 { solar: [12, 24] }');
  const keys = Object.keys(date);
  if (keys.length !== 1 || !DATE_KEYS.includes(keys[0])) {
    fail(`date 要剛好寫 ${DATE_KEYS.join('、')} 其中一種，目前是 [${keys.join(', ')}]`);
  }
  const [key] = keys;
  const v = date[key];
  if (key === 'solar' && !isMonthDay(v, SOLAR_MAX)) fail('date.solar 要是 [月, 日]，月 1～12，日要是那個月有的日子');
  if (key === 'lunar' && !isMonthDay(v, LUNAR_MAX)) fail('date.lunar 要是 [月, 日]，月 1～12，日 1～30');
  if (key === 'term' && !(isNum(v) && v >= 0 && v < 360)) fail('date.term 要是 0 到 360 之間的太陽黃經度數');
  if (key === 'lunarEve' && v !== true) fail('date.lunarEve 只能是 true');
}

function checkWeather(w, fail) {
  if (!isObj(w)) fail('weather 要是物件');
  if (!WEATHER_KINDS.includes(w.kind)) fail(`weather.kind 要是 ${WEATHER_KINDS.join('、')} 其中一個`);
  if (w.intensity !== undefined && !(isNum(w.intensity) && w.intensity >= 0 && w.intensity <= 1)) {
    fail('weather.intensity 要是 0 到 1 的數字');
  }
  if (w.visibilityM !== undefined && !(isNum(w.visibilityM) && w.visibilityM > 0)) {
    fail('weather.visibilityM 要是大於 0 的數字（公尺）');
  }
  if (w.fadeS !== undefined && !(isNum(w.fadeS) && w.fadeS > 0)) fail('weather.fadeS 要是大於 0 的秒數');
}

function checkClimate(c, fail) {
  if (!isObj(c)) fail('climate 要是物件');
  if (!(isNum(c.wetShare) && c.wetShare >= 0 && c.wetShare <= 1)) fail('climate.wetShare 要是 0 到 1 的數字');
  if (!(Array.isArray(c.wetMinutes) && c.wetMinutes.length === 2 && isNum(c.wetMinutes[0])
    && isNum(c.wetMinutes[1]) && c.wetMinutes[0] > 0 && c.wetMinutes[0] <= c.wetMinutes[1])) {
    fail('climate.wetMinutes 要是 [最短, 最長]，都大於 0，最短不能比最長大');
  }
  if (!(isNum(c.stormShare) && c.stormShare >= 0 && c.stormShare <= 1)) fail('climate.stormShare 要是 0 到 1 的數字');
}

function checkShuffle(s, fail) {
  if (!isObj(s)) fail('shuffle 要是物件');
  if (!(isNum(s.everyS) && s.everyS > 0)) fail('shuffle.everyS 要是大於 0 的秒數');
  if (!(isNum(s.fadeS) && s.fadeS > 0)) fail('shuffle.fadeS 要是大於 0 的秒數');
}

/**
 * 檢查一份節日表的格式。有錯就丟出說明清楚的錯誤，沒錯回傳原本的表。
 * 沒列出的欄位不檢查，也不會被去掉。
 */
export function checkHolidays(table) {
  if (!Array.isArray(table)) throw new TypeError('節日表要是陣列');
  const seen = new Set();
  table.forEach((h, i) => {
    const label = `節日表第 ${i + 1} 筆`;
    if (!isObj(h)) throw new TypeError(`${label}：要是物件`);
    if (typeof h.id !== 'string' || h.id === '') throw new TypeError(`${label}：id 要是非空字串`);
    const fail = (msg) => { throw new TypeError(`${label}（${h.id}）：${msg}`); };
    if (seen.has(h.id)) fail('id 重複');
    seen.add(h.id);

    if (h.name !== undefined && !isObj(h.name)) fail('name 要是物件，例如 { zh, en }');
    checkDate(h.date, fail);
    if (h.days !== undefined && !(Number.isInteger(h.days) && h.days >= 1)) fail('days 要是 1 以上的整數');
    if (h.afterDays !== undefined && !(Number.isInteger(h.afterDays) && h.afterDays >= 0)) fail('afterDays 要是 0 以上的整數（最後一天後面多延幾天）');
    if (h.hours !== undefined) {
      const hr = h.hours;
      if (!(Array.isArray(hr) && hr.length === 2 && isNum(hr[0]) && isNum(hr[1]) && hr[0] >= 0 && hr[0] < hr[1])) {
        fail('hours 要是 [開始, 結束]，從第一天 0 時算起的小時數，0 ≤ 開始 < 結束；寫了就蓋過 days 和 afterDays 算出來的起訖');
      }
    }
    const given = ['weather', 'climate', 'shuffle'].filter((k) => h[k] !== undefined && h[k] !== null);
    if (given.length > 1) fail(`weather、climate、shuffle 只能三選一，目前有 ${given.join('、')}`);
    if (h.weather != null) checkWeather(h.weather, fail);
    if (h.climate != null) checkClimate(h.climate, fail);
    if (h.shuffle != null) checkShuffle(h.shuffle, fail);
    if (h.sky != null && !isObj(h.sky)) fail('sky 要是物件或 null');
    if (h.priority !== undefined && !isNum(h.priority)) fail('priority 要是數字');
    if (h.tags !== undefined && !(Array.isArray(h.tags) && h.tags.every((t) => typeof t === 'string'))) {
      fail('tags 要是字串陣列');
    }
  });
  return table;
}

// 自訂的表只檢查一次
const CHECKED = new WeakSet([DEFAULT_HOLIDAYS]);

// ─── 節氣 ──────────────────────────────────────────────────────────────────────

const termCache = new Map();

// 某一年（UTC 的年份）裡，太陽黃經到達 targetDeg 的那一刻（毫秒）。一年一定剛好一次。
function termMoment(targetDeg, year) {
  const key = `${targetDeg}@${year}`;
  if (termCache.has(key)) return termCache.get(key);
  // 差值換算到 [−180, 180)，經過目標度數時由負變成非負
  const diff = (t) => ((sunEclipticLonDeg(t) - targetDeg + 540) % 360) - 180;
  const end = Date.UTC(year + 1, 0, 1);
  let found = null;
  for (let t = Date.UTC(year, 0, 1); t < end; t += DAY_MS) {
    if (diff(t) < 0 && diff(t + DAY_MS) >= 0) {
      let lo = t;
      let hi = t + DAY_MS;
      for (let i = 0; i < 50; i++) {
        const mid = (lo + hi) / 2;
        if (diff(mid) < 0) lo = mid; else hi = mid;
      }
      found = Math.round(hi);
      break;
    }
  }
  if (found !== null && found >= end) found = null;
  termCache.set(key, found);
  return found;
}

// ─── 查詢 ──────────────────────────────────────────────────────────────────────

// 每個 warn 函式各自記住警告過的「節日@年份」，同一個節日同一年只警告一次
const warned = new WeakMap();
function warnOnce(warn, id, year, message) {
  if (typeof warn !== 'function') return;
  let set = warned.get(warn);
  if (!set) { set = new Set(); warned.set(warn, set); }
  const key = `${id}@${year}`;
  if (set.has(key)) return;
  set.add(key);
  warn(message, { id, year });
}

// 舊的節日表可能還寫著 fantasy：這個欄位已經拿掉，不擋，忽略它。每個 warn 函式對同一份表只提醒一次
const fantasyWarned = new WeakMap();
function warnFantasy(warn, table) {
  if (typeof warn !== 'function') return;
  let seen = fantasyWarned.get(warn);
  if (!seen) { seen = new WeakSet(); fantasyWarned.set(warn, seen); }
  if (seen.has(table)) return;
  const ids = table.filter((h) => isObj(h) && Object.hasOwn(h, 'fantasy')).map((h) => h.id);
  if (!ids.length) return;
  seen.add(table);
  warn(`節日 ${ids.join('、')} 寫了 fantasy，這個欄位已經拿掉，會被忽略`, { ids });
}

const OUT_OF_TABLE = Symbol('out-of-table');

// 這個節日在第 year 年的第一天，回傳 dayOf 判斷的那一天的 0 時。
// 沒有這一天回傳 null；農曆超出表的範圍回傳 OUT_OF_TABLE。
function firstDay(h, year, dayOf) {
  const { date } = h;
  const atLabel = (utcMidnight) => dayOf(utcMidnight + HALF_DAY_MS);
  if (date.solar) {
    const [m, d] = date.solar;
    const label = Date.UTC(year, m - 1, d);
    if (new Date(label).getUTCMonth() !== m - 1) return null; // 非閏年的 2/29
    return atLabel(label);
  }
  if (date.lunar || date.lunarEve) {
    if (year < LUNAR_FIRST_YEAR || year > LUNAR_LAST_YEAR) return OUT_OF_TABLE;
    if (date.lunarEve) return atLabel(lunarNewYearMs(year) - DAY_MS);
    const label = lunarToDayMs(year, date.lunar[0], date.lunar[1]);
    return label === null ? null : atLabel(label);
  }
  const moment = termMoment(date.term, year);
  return moment === null ? null : dayOf(moment);
}

function occurrences(fromMs, toMs, options) {
  const { table = DEFAULT_HOLIDAYS, dayOf = towerDay, warn } = options ?? {};
  if (!CHECKED.has(table)) { checkHolidays(table); CHECKED.add(table); }
  warnFantasy(warn, table);
  const day = (ms) => {
    const v = dayOf(ms);
    if (!Number.isFinite(v)) throw new TypeError('dayOf 要回傳一天的 0 時（毫秒）');
    return v;
  };
  const yearOf = (dayStart) => new Date(day(dayStart) + HALF_DAY_MS).getUTCFullYear();
  const yFrom = yearOf(fromMs);
  const yTo = yearOf(toMs);
  const out = [];
  for (const h of table) {
    const span = h.days ?? 1;
    const [a, b] = h.hours ?? [0, 24 * (span + (h.afterDays ?? 0))];
    for (let y = yFrom - 1; y <= yTo + 1; y++) {
      const d0 = firstDay(h, y, day);
      if (d0 === OUT_OF_TABLE) {
        // 只有查詢的時間碰到這一年才警告，不為了檢查前後一年而吵
        if (y >= yFrom && y <= yTo) {
          warnOnce(warn, h.id, y, `農曆節日 ${h.id} 在 ${y} 年超出農曆表的範圍（${LUNAR_FIRST_YEAR}～${LUNAR_LAST_YEAR}），這一年不觸發`);
        }
        continue;
      }
      if (d0 === null) continue;
      const startMs = d0 + a * H_MS;
      const endMs = d0 + b * H_MS;
      if (startMs > toMs || endMs <= fromMs) continue;
      // 節日本身的結束：預設是最後一天的 24 時（不超過整段的結束）；
      // 自己寫了 hours 就照 hours，沒有「多延的那一段」，所以核心結束就是整段結束
      const coreEndMs = h.hours !== undefined ? endMs : Math.min(d0 + span * DAY_MS, endMs);
      out.push({
        id: h.id,
        occurrence: `${h.id}@${yearOf(d0)}`,
        startMs,
        coreEndMs,
        endMs,
        tags: h.tags ?? [],
        sky: h.sky ?? null,
        priority: h.priority ?? 0,
        weather: h.weather ?? null,
        climate: h.climate ?? null,
        shuffle: h.shuffle ?? null,
      });
    }
  }
  return out;
}

const byId = (x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/**
 * 那一刻進行中的節日。照 priority 由大到小，同分的照開始時刻由晚到早。
 * @param {number} ms
 * @param {{table?: object[], dayOf?: (ms:number)=>number, warn?: (message:string, info:object)=>void}} [options]
 */
export function holidaysAt(ms, options) {
  return occurrences(ms, ms, options)
    .filter((o) => o.startMs <= ms && ms < o.endMs)
    .sort((x, y) => (y.priority - x.priority) || (y.startMs - x.startMs) || byId(x, y));
}

/**
 * 這段時間內開始或進行中的節日，照開始時刻排（同時開始的，priority 大的在前）。
 */
export function holidaysBetween(fromMs, toMs, options) {
  if (!(fromMs <= toMs)) throw new RangeError('holidaysBetween：fromMs 不能比 toMs 晚');
  return occurrences(fromMs, toMs, options)
    .sort((x, y) => (x.startMs - y.startMs) || (y.priority - x.priority) || byId(x, y));
}
