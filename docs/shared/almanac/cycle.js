// 照樓層的天氣清單抽天氣。純函式，全程整數：不讀時鐘、不用亂數函式、不記上一次的結果。
//
// 清單由層主寫（這一層有哪些天氣、各占多少），這裡只吃已經換成整數權重的清單：
//   [{ state: 'clear_sky', weight: 72, kind: 'clear' }, { state: 'passing_clouds', weight: 20, kind: null }, …]
// kind 是 clear、overcast、rain、storm、snow、fog 其中之一（WEATHER_KINDS，說明見 templates/WEATHER_KIND.md），或 null（沒有對應的種類）。
//
// 做法：把時間切成固定的 30 分鐘一格（塔內時間，從開服日 0 時起算）。每一格各抽一次：
//   r = 雜湊(這一層的種子, 格子編號) 除以 權重總和 的餘數，
//   照清單的順序累加權重，第一個累加值大於 r 的就是這一格的天氣。
// 連續幾格抽到同一個索引，算同一段。
// 每一步的整數運算和對照答案寫在 CYCLE.md，給要用別的語言重做的人看。

import { LAUNCH_DAY_MS, seasonAt } from './weather.js';

export const SLOT_MS = 1_800_000;        // 一格 30 分鐘
export const MAX_RUN_SLOTS = 48;         // 找「同一段」時，往前往後各最多看幾格
export const SHUFFLE_SLOT_MS = 120_000;  // 愚人節每 2 分鐘換一次
export const SHUFFLE_SALT = 0x2c9a7f13;  // 愚人節的抽法用的固定的鹽，讓它和平常的抽法不會抽出一樣的序列
// 天氣分類的允許值：只認這六個小寫字串，一字不差（不去空白、不轉大小寫）。曆書和主程式的曆書服務檢查分類都用這一份；產生器（Python）另外有一份，測試會對照說明文件
export const WEATHER_KINDS = Object.freeze(['clear', 'overcast', 'rain', 'storm', 'snow', 'fog']);
const MAX_TOTAL = 4294967295;            // 權重總和的上限（32 位元無號整數的最大值）
const DAY_MS = 86_400_000;
const SLOTS_PER_DAY = 48;
const SEASONS = ['spring', 'plum', 'summer', 'autumn', 'winter'];

// 季節倍數，先乘 2 的整數版：×1 是 2，×1.5 是 3，×0.5 是 1。沒寫的都是 ×1，沒有 kind 的永遠是 ×1
const SEASON_HALVES = Object.freeze({
  plum: Object.freeze({ rain: 3, storm: 3 }),
  summer: Object.freeze({ storm: 3 }),
  winter: Object.freeze({ snow: 3, storm: 1 }),
});

const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// ─── 雜湊、種子、格子 ─────────────────────────────────────────────────────────

/**
 * 兩個 32 位元整數進去，一個 0 到 4294967295 的整數出來。
 * 和共用天空的 hash01 同一組運算，只是不除以 4294967296：Math.floor(hash01(a, b) × 4294967296)。
 */
export function hashU32(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

function checkMs(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${name} 要是有限的毫秒數，收到 ${show(v)}`);
}

function checkInteger(v, name) {
  if (!Number.isInteger(v)) throw new TypeError(`${name} 要是整數，收到 ${show(v)}`);
}

function checkSeed(floorSeed) {
  if (!Number.isInteger(floorSeed) || floorSeed < 0 || floorSeed > MAX_TOTAL) {
    throw new TypeError(`floorSeed 要是 0 到 ${MAX_TOTAL} 的整數，收到 ${show(floorSeed)}`);
  }
}

/** 這一層的種子：hashU32(全塔種子, 樓層)。和 weather.js 的 seedFor 相同。 */
export function floorSeedOf(towerSeed, floor) {
  checkInteger(towerSeed, 'towerSeed');
  checkInteger(floor, 'floor');
  return hashU32(towerSeed, floor);
}

// 向下取整的除法（負數往更小的方向），用整數檢查一次，不靠浮點數的邊界
function floorDiv(x, d) {
  let q = Math.floor(x / d);
  if (q * d > x) q -= 1;
  else if ((q + 1) * d <= x) q += 1;
  return q;
}

/** 那一刻所在的格子編號：開服日塔內 0 時是 0，每 30 分鐘加 1，之前是負的。 */
export function slotOf(ms) {
  checkMs(ms, 'ms');
  return floorDiv(ms - LAUNCH_DAY_MS, SLOT_MS);
}

/** 某一格開始的時刻（毫秒）。 */
export function slotStartMs(slot) {
  checkInteger(slot, 'slot');
  return LAUNCH_DAY_MS + slot * SLOT_MS;
}

/** 愚人節用的格子編號，格子長度預設 2 分鐘；同樣從開服日塔內 0 時起算。 */
export function shuffleSlotOf(ms, slotMs = SHUFFLE_SLOT_MS) {
  checkMs(ms, 'ms');
  if (!Number.isInteger(slotMs) || slotMs <= 0) throw new TypeError(`slotMs 要是正整數（毫秒），收到 ${show(slotMs)}`);
  return floorDiv(ms - LAUNCH_DAY_MS, slotMs);
}

// ─── 檢查清單 ─────────────────────────────────────────────────────────────────

function prepareList(list) {
  if (!Array.isArray(list)) throw new TypeError(`list 要是陣列，收到 ${show(list)}`);
  if (list.length === 0) throw new TypeError('list 不能是空的，至少要有一項天氣');
  let total = 0;
  const items = list.map((entry, i) => {
    const at = `list[${i}]`;
    if (!isObject(entry)) throw new TypeError(`${at} 要是物件，收到 ${show(entry)}`);
    if (typeof entry.state !== 'string' || entry.state === '') throw new TypeError(`${at}.state 要是非空字串，收到 ${show(entry.state)}`);
    if (!Number.isInteger(entry.weight) || entry.weight <= 0) throw new TypeError(`${at}.weight 要是正整數，收到 ${show(entry.weight)}`);
    if (entry.kind !== null && !WEATHER_KINDS.includes(entry.kind)) {
      throw new TypeError(`${at}.kind 要是 ${WEATHER_KINDS.join('、')} 其中一個，或 null，收到 ${show(entry.kind)}`);
    }
    total += entry.weight;
    return { state: entry.state, weight: entry.weight, kind: entry.kind };
  });
  if (total > MAX_TOTAL) throw new TypeError(`list 的權重總和不能超過 ${MAX_TOTAL}，收到 ${total}`);
  return items;
}

// ─── 季節倍數 ─────────────────────────────────────────────────────────────────

function checkSeason(v) {
  if (!isObject(v)) throw new TypeError(`季節要是季節名稱、{ from, to, percent } 或回傳它們的函式，收到 ${show(v)}`);
  for (const key of ['from', 'to']) {
    if (!SEASONS.includes(v[key])) throw new TypeError(`季節的 ${key} 要是 ${SEASONS.join('、')} 其中一個，收到 ${show(v[key])}`);
  }
  if (!Number.isInteger(v.percent) || v.percent < 0 || v.percent > 100) {
    throw new TypeError(`季節的 percent 要是 0 到 100 的整數（換季漸變時，後一季占幾成），收到 ${show(v.percent)}`);
  }
  return { from: v.from, to: v.to, percent: v.percent };
}

const FADE_DAYS = 3;

/**
 * 那一天的季節混合：{ from, to, percent }。平常 from 和 to 是同一季、percent 是 0；
 * 換季的前後各 3 天，從前一季漸變到後一季。做法和 weather.js 的 climateAt 一樣，
 * 只是混合比例取整數：後一季占 percent 成（0 到 100），percent ＝ floor((100 × n + 3) ÷ 6)，n 是 0 到 5。
 */
export function seasonMixAt(ms) {
  checkMs(ms, 'ms');
  const seasons = [];
  for (let k = -FADE_DAYS; k <= FADE_DAYS; k++) seasons.push(seasonAt(ms + k * DAY_MS));
  const today = seasons[FADE_DAYS];
  const before = seasons[0];
  const after = seasons[2 * FADE_DAYS];
  if (before === after) return { from: today, to: today, percent: 0 };
  // 視窗裡新的一季的第一天離今天幾天（0 是今天）
  let k = -FADE_DAYS + 1;
  while (k <= FADE_DAYS && seasons[k + FADE_DAYS] === seasons[k + FADE_DAYS - 1]) k++;
  const n = FADE_DAYS - k;
  return { from: before, to: after, percent: floorDiv(100 * n + 3, 2 * FADE_DAYS) };
}

// 這一天用的季節混合；沒開就是 null。option 可以是 true（用 seasonMixAt）、季節名稱、{ from, to, percent }，或回傳它們的函式
function seasonOn(option, dayMs) {
  if (option === undefined || option === null || option === false) return null;
  let v = option;
  if (typeof v === 'function') v = v(dayMs);
  if (v === undefined || v === null || v === false) return null;
  if (v === true) return seasonMixAt(dayMs);
  if (typeof v === 'string') return checkSeason({ from: v, to: v, percent: 0 });
  return checkSeason(v);
}

/**
 * 乘過季節倍數之後的權重和總和。season 是 null（不乘）或 { from, to, percent }。
 * 每個權重乘上 (前一季的倍數 × (100 − percent) ＋ 後一季的倍數 × percent)，倍數用「先乘 2」的整數（1、2、3），
 * 所以都是正整數，不會有 0，也不經過小數。所有項目乘的是同一個尺度，所以比例只看倍數的相對大小。
 */
export function effectiveWeights(list, season = null) {
  const items = prepareList(list);
  return scaled(items, season === null || season === undefined ? null : checkSeason(season));
}

function scaled(items, season) {
  if (season === null) {
    return { weights: items.map((e) => e.weight), total: items.reduce((s, e) => s + e.weight, 0) };
  }
  const halves = (name, kind) => (kind !== null && SEASON_HALVES[name]?.[kind]) || 2;
  const weights = items.map((e) => e.weight * (halves(season.from, e.kind) * (100 - season.percent) + halves(season.to, e.kind) * season.percent));
  const total = weights.reduce((s, w) => s + w, 0);
  if (total > MAX_TOTAL) throw new TypeError(`開了季節倍數之後，權重總和不能超過 ${MAX_TOTAL}，收到 ${total}`);
  return { weights, total };
}

// ─── 抽 ───────────────────────────────────────────────────────────────────────

function indexFor(weights, total, floorSeed, slot) {
  const r = hashU32(floorSeed, slot) % total;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (acc > r) return i;
  }
  return weights.length - 1; // 走不到：權重都是正整數，累加到最後一定大於 r
}

// 同一次呼叫裡，每一天的季節混合只算一次
function makePicker(items, floorSeed, seasonOption) {
  const plain = scaled(items, null);
  const perDay = new Map();
  return (slot) => {
    if (seasonOption === undefined || seasonOption === null || seasonOption === false) return indexFor(plain.weights, plain.total, floorSeed, slot);
    const day = floorDiv(slot, SLOTS_PER_DAY);
    let table = perDay.get(day);
    if (table === undefined) {
      const season = seasonOn(seasonOption, LAUNCH_DAY_MS + day * DAY_MS);
      table = season === null ? plain : scaled(items, season);
      perDay.set(day, table);
    }
    return indexFor(table.weights, table.total, floorSeed, slot);
  };
}

/** 這一格抽到清單的第幾項（從 0 數）。season 不給就完全照清單的權重。 */
export function pickIndex(list, floorSeed, slot, season) {
  const items = prepareList(list);
  checkSeed(floorSeed);
  checkInteger(slot, 'slot');
  return makePicker(items, floorSeed, season)(slot);
}

/**
 * 那一刻的天氣：{ state, kind, index, slot, startMs, endMs, untilMs }。
 * 連續幾格抽到同一個索引算同一段：startMs 是這一段第一格的開始，endMs（也是 untilMs）是最後一格的結束。
 * 往前往後各最多看 48 格（24 小時），超過就以 48 格為界。
 * options.season：不給（預設）就完全照清單的權重；給了才乘季節倍數，見 effectiveWeights。
 */
export function cycleWeatherAt(ms, list, floorSeed, options) {
  checkMs(ms, 'ms');
  const items = prepareList(list);
  checkSeed(floorSeed);
  const pick = makePicker(items, floorSeed, options?.season);
  const slot = slotOf(ms);
  const index = pick(slot);
  let first = slot;
  for (let i = 1; i <= MAX_RUN_SLOTS && pick(slot - i) === index; i++) first = slot - i;
  let last = slot;
  for (let i = 1; i <= MAX_RUN_SLOTS && pick(slot + i) === index; i++) last = slot + i;
  const endMs = slotStartMs(last + 1);
  return { state: items[index].state, kind: items[index].kind, index, slot, startMs: slotStartMs(first), endMs, untilMs: endMs };
}

/**
 * 這段時間 [fromMs, toMs) 內的段落，照時間排好、頭尾相接，每段 { state, kind, index, startMs, endMs }。
 * 和這段時間有重疊的段落都會回傳，頭尾的段落不裁剪。
 * 找每一段的起訖時，往前（從 fromMs 起）和往後（到 toMs 止）各多看 48 格，超過就以 48 格為界；
 * 範圍裡面的段落是完整的。
 */
export function cycleSpells(fromMs, toMs, list, floorSeed, options) {
  checkMs(fromMs, 'fromMs');
  checkMs(toMs, 'toMs');
  if (toMs < fromMs) throw new RangeError(`toMs 不能比 fromMs 早，收到 ${fromMs} 到 ${toMs}`);
  const items = prepareList(list);
  checkSeed(floorSeed);
  if (toMs === fromMs) return [];
  const pick = makePicker(items, floorSeed, options?.season);
  const s0 = slotOf(fromMs);
  let s1 = slotOf(toMs);
  if (slotStartMs(s1) >= toMs) s1 -= 1;
  const lo = s0 - MAX_RUN_SLOTS;
  const hi = s1 + MAX_RUN_SLOTS;
  const out = [];
  let runStart = lo;
  let runIndex = pick(lo);
  const close = (endSlotExclusive) => {
    const startMs = slotStartMs(runStart);
    const endMs = slotStartMs(endSlotExclusive);
    if (endMs > fromMs && startMs < toMs) {
      out.push({ state: items[runIndex].state, kind: items[runIndex].kind, index: runIndex, startMs, endMs });
    }
  };
  for (let slot = lo + 1; slot <= hi; slot++) {
    const index = pick(slot);
    if (index !== runIndex) {
      close(slot);
      runStart = slot;
      runIndex = index;
    }
  }
  close(hi + 1);
  return out;
}

/**
 * 愚人節：不看權重，從清單裡等機率抽。
 * 索引 ＝ hashU32(floorSeed 互斥或 SHUFFLE_SALT, shuffleSlot) 除以 清單長度 的餘數。
 * shuffleSlot 是 shuffleSlotOf 算出來的格子編號（現在每格 2 分鐘）。
 */
export function shuffleIndex(list, floorSeed, shuffleSlot) {
  const items = prepareList(list);
  checkSeed(floorSeed);
  checkInteger(shuffleSlot, 'shuffleSlot');
  return hashU32((floorSeed ^ SHUFFLE_SALT) >>> 0, shuffleSlot) % items.length;
}
