// 合成「這一刻、這一層，天氣是什麼、是什麼季節、有哪些節日」。純函式。
//
// 天氣排程（weather.js）和節日日曆（calendar.js）各算各的，樓層要的是合起來的一份答案。
// 這裡只做合成的規則：不碰計時器、不訂閱、不派送事件、不畫任何東西，所以同一刻、同一層，
// 每台電腦算出來的結果都一樣，而且不需要先問過之前的時刻。
//
// 優先序（左邊蓋過右邊）：
//   全塔事件 ＞ 劇情覆寫 ＞ 樓層固定 ＞ 節日 ＞ 季節氣候和排程
// 「這一層不要排程的天氣」（weather: false）視同固定的晴天，排在樓層固定那一級。
//
// `shown`（通用天氣換成這一層實際的樣子）不在這裡換算，一律是 null。

import { AINCRAD_LAUNCH_MS, hash01, jstMidnight } from '../sky/sky-core.js';
import { weatherAt, seedFor, seasonAt, climateAt, LAUNCH_DAY_MS } from './weather.js';
import { DEFAULT_HOLIDAYS, towerDay, holidaysAt, holidaysBetween, checkHolidays } from './calendar.js';
import { cycleWeatherAt, shuffleIndex, shuffleSlotOf, effectiveWeights, WEATHER_KINDS } from './cycle.js';

const SEC_MS = 1000;
const SEASONS = ['spring', 'plum', 'summer', 'autumn', 'winter'];
const LEVELS = ['event', 'story'];

const HOLIDAY_FADE_S = 90;   // 節日和樓層固定的天氣沒寫淡入淡出時用的秒數
const CYCLE_FADE_S = 90;     // 照樓層清單抽到的天氣，換天氣時淡入淡出的秒數
const OVERRIDE_FADE_S = 20;  // 覆寫沒寫淡入淡出時用的秒數
const FIXED_INTENSITY = 0.6; // 固定天氣沒寫強度時用的強度（晴天是 0）

// shuffle 每一格的格子從開服那天塔的 0 時開始排，所以同一刻不管從哪裡問都在同一格
const GRID_ORIGIN_MS = jstMidnight(AINCRAD_LAUNCH_MS);
const SALT_SHUFFLE_KIND = 0x2f6b9c13;
const SALT_SHUFFLE_POWER = 0x5d1e8a47;

const round4 = (x) => Math.round(x * 1e4) / 1e4;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
const defaultIntensity = (kind) => (kind === 'clear' ? 0 : FIXED_INTENSITY);

// ─── 檢查樓層設定 ─────────────────────────────────────────────────────────────

// 氣候參數的檢查交給天氣模組：它丟的錯本來就說明了是哪個欄位。
function checkClimateParams(c, label) {
  if (!isObj(c)) throw new TypeError(`${label} 要是參數物件，收到 ${show(c)}`);
  try {
    weatherAt(0, c, 1);
  } catch (e) {
    e.message = `${label}：${e.message}`;
    throw e;
  }
  return { wetShare: c.wetShare, wetMinutes: [...c.wetMinutes], stormShare: c.stormShare };
}

function checkClimate(climate) {
  if (!isObj(climate)) throw new TypeError(`climate 要是參數物件或五季的表，收到 ${show(climate)}`);
  // 有任何一個季節的名字，就當成五季的表
  if (SEASONS.some((s) => s in climate)) {
    const table = {};
    for (const s of SEASONS) {
      if (!(s in climate)) throw new TypeError(`climate 是五季的表時，每一季都要有，缺 ${s}`);
      table[s] = checkClimateParams(climate[s], `climate.${s}`);
    }
    return table;
  }
  return checkClimateParams(climate, 'climate');
}

function checkFixed(fixed) {
  if (!isObj(fixed)) throw new TypeError(`fixed 要是 { kind, intensity, visibilityM? }，收到 ${show(fixed)}`);
  if (!WEATHER_KINDS.includes(fixed.kind)) {
    throw new TypeError(`fixed.kind 要是 ${WEATHER_KINDS.join('、')} 其中一個，收到 ${show(fixed.kind)}`);
  }
  if (fixed.intensity !== undefined && !(isNum(fixed.intensity) && fixed.intensity >= 0 && fixed.intensity <= 1)) {
    throw new TypeError(`fixed.intensity 要是 0 到 1 的數字，收到 ${show(fixed.intensity)}`);
  }
  if (fixed.visibilityM !== undefined && fixed.visibilityM !== null && !(isNum(fixed.visibilityM) && fixed.visibilityM > 0)) {
    throw new TypeError(`fixed.visibilityM 要是大於 0 的公尺數，收到 ${show(fixed.visibilityM)}`);
  }
  return {
    kind: fixed.kind,
    intensity: fixed.intensity ?? defaultIntensity(fixed.kind),
    visibilityM: fixed.visibilityM ?? null,
  };
}

function checkHolidaySetting(h) {
  if (h === undefined || h === true) return { off: [], add: [] };
  if (h === false) return false;
  if (!isObj(h)) throw new TypeError(`holidays 要是 false 或 { off, add }，收到 ${show(h)}`);
  const off = h.off ?? [];
  if (!Array.isArray(off) || !off.every((id) => typeof id === 'string')) {
    throw new TypeError(`holidays.off 要是節日 id 的字串陣列，收到 ${show(h.off)}`);
  }
  const add = h.add ?? [];
  if (!Array.isArray(add)) throw new TypeError(`holidays.add 要是節日定義的陣列，收到 ${show(h.add)}`);
  try {
    checkHolidays(add);
  } catch (e) {
    e.message = `holidays.add：${e.message}`;
    throw e;
  }
  // 自己加的節日不能和還留著的預設節日撞 id：撞了之後每次合成都會丟錯，那一層永遠算不出快照
  const kept = new Set(DEFAULT_HOLIDAYS.map((d) => d.id).filter((id) => !off.includes(id)));
  const clash = add.find((a) => kept.has(a.id));
  if (clash) {
    throw new TypeError(`holidays.add：節日 id「${clash.id}」和預設節日重複。要自己加的話，先在 holidays.off 寫上「${clash.id}」把預設的關掉，或換一個 id`);
  }
  return { off: [...off], add: [...add] };
}

/**
 * 檢查樓層的設定，回傳整理好的設定（不改傳進來的物件；整理過的再整理一次結果相同）。
 * 沒列出的欄位不理會，也不會出現在結果裡。
 */
export function checkConfig(config) {
  if (config === undefined || config === null) config = {};
  if (!isObj(config)) throw new TypeError(`config 要是物件，收到 ${show(config)}`);

  if (config.weather !== undefined && typeof config.weather !== 'boolean') {
    throw new TypeError(`weather 要是 true 或 false，收到 ${show(config.weather)}`);
  }
  const holidays = checkHolidaySetting(config.holidays);

  // mode 沒寫是 null：這一層有天氣清單就照清單抽，沒有就照季節排程（由 composeSnapshot 的 cycle 選項決定）
  const mode = config.mode ?? null;
  if (mode !== null && mode !== 'tower' && mode !== 'fixed' && mode !== 'cycle') {
    throw new TypeError(`mode 要是 'tower'、'fixed' 或 'cycle'，收到 ${show(config.mode)}`);
  }
  if (config.season !== undefined && typeof config.season !== 'boolean') {
    throw new TypeError(`season 要是 true 或 false，收到 ${show(config.season)}`);
  }
  let fixed = null;
  if (mode === 'fixed') {
    if (config.fixed === undefined || config.fixed === null) {
      throw new TypeError("mode 是 'fixed' 時，fixed 要寫天氣，例如 { kind: 'rain', intensity: 0.5 }");
    }
    fixed = checkFixed(config.fixed);
  } else if (config.fixed !== undefined && config.fixed !== null) {
    throw new TypeError("fixed 只在 mode 是 'fixed' 時使用");
  }

  const climate = config.climate === undefined || config.climate === null ? null : checkClimate(config.climate);
  return { weather: config.weather ?? true, holidays, mode, fixed, climate, season: config.season ?? false };
}

// ─── 檢查覆寫和選項 ───────────────────────────────────────────────────────────

function checkOverrides(overrides) {
  if (!Array.isArray(overrides)) throw new TypeError(`overrides 要是陣列，收到 ${show(overrides)}`);
  return overrides.map((o, i) => {
    const label = `overrides[${i}]`;
    if (!isObj(o)) throw new TypeError(`${label} 要是物件，收到 ${show(o)}`);
    if (!LEVELS.includes(o.level)) throw new TypeError(`${label}.level 要是 'event' 或 'story'，收到 ${show(o.level)}`);
    if (!WEATHER_KINDS.includes(o.kind)) throw new TypeError(`${label}.kind 要是 ${WEATHER_KINDS.join('、')} 其中一個，收到 ${show(o.kind)}`);
    if (o.intensity !== undefined && !(isNum(o.intensity) && o.intensity >= 0 && o.intensity <= 1)) {
      throw new TypeError(`${label}.intensity 要是 0 到 1 的數字，收到 ${show(o.intensity)}`);
    }
    // 0 是合法的：馬上切換、不淡入
    if (o.fadeS !== undefined && !(isNum(o.fadeS) && o.fadeS >= 0)) {
      throw new TypeError(`${label}.fadeS 要是 0 以上的秒數（0 是馬上切換），收到 ${show(o.fadeS)}`);
    }
    if (o.visibilityM !== undefined && o.visibilityM !== null && !(isNum(o.visibilityM) && o.visibilityM > 0)) {
      throw new TypeError(`${label}.visibilityM 要是大於 0 的公尺數，收到 ${show(o.visibilityM)}`);
    }
    if (o.untilMs !== undefined && o.untilMs !== null && !isNum(o.untilMs)) {
      throw new TypeError(`${label}.untilMs 要是毫秒數，收到 ${show(o.untilMs)}`);
    }
    return o;
  });
}

// 把選項整理成一份內部用的資料。預報會一直重複查，所以只整理一次。
function prepare(options) {
  const opts = options ?? {};
  const towerSeed = opts.towerSeed ?? 1;
  if (!Number.isInteger(towerSeed)) throw new TypeError(`towerSeed 要是整數，收到 ${show(opts.towerSeed)}`);
  const dayOf = opts.dayOf ?? towerDay;
  if (typeof dayOf !== 'function') throw new TypeError(`dayOf 要是函式，收到 ${show(opts.dayOf)}`);
  const config = checkConfig(opts.config);
  const overrides = checkOverrides(opts.overrides ?? []);

  // 這一層的天氣清單（由呼叫的人傳進來，這裡不匯入資料檔）：沒寫 mode 時有清單就照清單抽
  let cycle = null;
  if (opts.cycle !== undefined && opts.cycle !== null) {
    try { effectiveWeights(opts.cycle, null); } catch (e) { e.message = `cycle：${e.message}`; throw e; }
    cycle = opts.cycle;
  }
  if (config.mode === 'cycle' && cycle === null) {
    throw new TypeError("mode 是 'cycle' 時，這一層要有天氣清單（options.cycle），這一層沒有清單");
  }
  const mode = config.mode ?? (cycle === null ? 'tower' : 'cycle');

  // 這一層實際用的節日表：先去掉被關掉的，再加上自己的
  const baseTable = opts.holidayTable ?? DEFAULT_HOLIDAYS;
  let table = baseTable;
  if (config.holidays !== false && (config.holidays.off.length || config.holidays.add.length)) {
    if (!Array.isArray(baseTable)) throw new TypeError('節日表要是陣列');
    table = [...baseTable.filter((h) => !config.holidays.off.includes(h?.id)), ...config.holidays.add];
  }

  const climate = config.climate === null ? undefined
    : 'spring' in config.climate ? (day) => climateAt(day, config.climate)
      : config.climate;
  return { towerSeed, dayOf, config, overrides, table, climate, mode, cycle, holidayOptions: { table, dayOf } };
}

function checkMs(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${name} 要是有限的毫秒數，收到 ${show(v)}`);
}

function checkFloor(floor) {
  if (!Number.isInteger(floor)) throw new TypeError(`floor 要是整數，收到 ${show(floor)}`);
}

// ─── 合成 ─────────────────────────────────────────────────────────────────────

const changesWeather = (h) => h.weather !== null || h.climate !== null || h.shuffle !== null;
// 照清單抽的時候：只改氣候的節日不作用（氣候參數是給季節排程用的濕、乾比例，套不到任意的清單上）
const changesWeatherIn = (ctx) => (ctx.mode === 'cycle' ? (h) => h.weather !== null || h.shuffle !== null : changesWeather);
const intensityForKind = (kind) => (kind === null ? null : defaultIntensity(kind));

// 同一級有好幾筆時用陣列裡最後一筆；有 untilMs 而且已經到了的不算
function activeOverride(overrides, level, ms) {
  for (let i = overrides.length - 1; i >= 0; i--) {
    const o = overrides[i];
    if (o.level === level && !(o.untilMs != null && o.untilMs <= ms)) return o;
  }
  return null;
}

// shuffle：每隔 everyS 秒用雜湊抽一次晴、雨或雷雨（三種機率相等，可能連續兩次相同）。
// 只用種子和格子的編號，所以同一刻、同一層的結果固定。
function shuffleWeather(shuffle, ms, seed) {
  const everyMs = Math.max(1, Math.round(shuffle.everyS * SEC_MS));
  const slot = Math.floor((ms - GRID_ORIGIN_MS) / everyMs);
  const kind = ['clear', 'rain', 'storm'][Math.min(2, Math.floor(hash01(seed ^ SALT_SHUFFLE_KIND, slot) * 3))];
  const power = hash01(seed ^ SALT_SHUFFLE_POWER, slot);
  // 強度的範圍和排程的雨、雷雨一樣
  const intensity = kind === 'clear' ? 0 : kind === 'rain' ? round4(0.35 + 0.45 * power) : round4(0.7 + 0.3 * power);
  return { kind, intensity, fadeS: shuffle.fadeS, endMs: GRID_ORIGIN_MS + (slot + 1) * everyMs };
}

// 在 (ms, bound) 之間，有沒有會讓天氣改變的節日開始。
// 目前已經有節日在決定天氣時，只有 priority 不低於它的才會接手（之後開始的，同分也算比較晚開始）。
function nextHolidayStart(ctx, ms, bound, holder) {
  let next = bound;
  for (const o of holidaysBetween(ms, bound, ctx.holidayOptions)) {
    if (o.startMs <= ms || o.startMs >= next || !changesWeatherIn(ctx)(o)) continue;
    if (holder && o.priority < holder.priority) continue;
    next = o.startMs;
  }
  return next;
}

function composeWeather(ctx, ms, floor, active, useOverrides) {
  const { config } = ctx;
  const seed = seedFor(ctx.towerSeed, floor);
  const make = (kind, intensity, fadeS, visibilityM, source, untilMs, shown = null) => (
    { kind, shown, intensity, fadeS, visibilityM: visibilityM ?? null, source, untilMs }
  );

  // 全塔事件、劇情覆寫：沒寫的欄位用預設，到覆寫自己的 untilMs 為止（沒寫就一直到有人撤掉）
  if (useOverrides) {
    for (const level of LEVELS) {
      const o = activeOverride(ctx.overrides, level, ms);
      if (o) return make(o.kind, o.intensity ?? defaultIntensity(o.kind), o.fadeS ?? OVERRIDE_FADE_S, o.visibilityM, level, o.untilMs ?? null);
    }
  }

  // 樓層固定：沒有下一次預定的改變（有覆寫的話，上面已經回傳了）
  if (ctx.mode === 'fixed') {
    const f = config.fixed;
    return make(f.kind, f.intensity, HOLIDAY_FADE_S, f.visibilityM, 'floor', null);
  }
  // 這一層不要排程的天氣，也不套用節日的天氣
  if (config.weather === false) return make('clear', 0, HOLIDAY_FADE_S, null, 'floor', null);

  // 節日：active 已經照 priority 由大到小、同分晚開始的在前排好
  const holder = active.find(changesWeatherIn(ctx));
  if (holder) {
    if (holder.weather) {
      const w = holder.weather;
      const until = nextHolidayStart(ctx, ms, holder.endMs, holder);
      return make(w.kind, w.intensity ?? defaultIntensity(w.kind), w.fadeS ?? HOLIDAY_FADE_S, w.visibilityM, 'holiday', until);
    }
    if (holder.shuffle && ctx.mode === 'cycle') {
      // 愚人節：不看權重，從這一層自己的清單裡等機率抽，每 everyS 秒一格
      const slotMs = Math.max(1, Math.round(holder.shuffle.everyS * SEC_MS));
      const slot = shuffleSlotOf(ms, slotMs);
      const item = ctx.cycle[shuffleIndex(ctx.cycle, seed, slot)];
      const until = nextHolidayStart(ctx, ms, Math.min(LAUNCH_DAY_MS + (slot + 1) * slotMs, holder.endMs), holder);
      return make(item.kind, intensityForKind(item.kind), holder.shuffle.fadeS, null, 'holiday', until, item.state);
    }
    if (holder.climate) {
      const s = weatherAt(ms, holder.climate, seed);
      const until = nextHolidayStart(ctx, ms, Math.min(s.endMs, holder.endMs), holder);
      return make(s.kind, s.intensity, s.fadeS, null, 'holiday', until);
    }
    const s = shuffleWeather(holder.shuffle, ms, seed);
    const until = nextHolidayStart(ctx, ms, Math.min(s.endMs, holder.endMs), holder);
    return make(s.kind, s.intensity, s.fadeS, null, 'holiday', until);
  }

  // 照這一層的清單抽（30 分鐘一格）
  if (ctx.mode === 'cycle') {
    const w = cycleWeatherAt(ms, ctx.cycle, seed, config.season ? { season: true } : undefined);
    const until = config.holidays === false ? w.endMs : nextHolidayStart(ctx, ms, w.endMs, null);
    return make(w.kind, intensityForKind(w.kind), CYCLE_FADE_S, null, 'cycle', until, w.state);
  }

  // 季節氣候和排程
  const s = weatherAt(ms, ctx.climate, seed);
  const until = config.holidays === false ? s.endMs : nextHolidayStart(ctx, ms, s.endMs, null);
  return make(s.kind, s.intensity, s.fadeS, null, 'schedule', until);
}

function snapshotWith(ctx, ms, floor, useOverrides) {
  const active = ctx.config.holidays === false ? [] : holidaysAt(ms, ctx.holidayOptions);
  const holidays = active
    .map((o) => ({
      id: o.id,
      occurrence: o.occurrence,
      startMs: o.startMs,
      coreEndMs: o.coreEndMs, // 節日本身的結束；endMs 是整段的結束（含最後一天後面多延的那一天）
      endMs: o.endMs,
      tags: [...o.tags],
      sky: o.sky ? { ...o.sky } : null,
    }))
    .sort((a, b) => (a.startMs - b.startMs) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    v: 1,
    ms,
    floor,
    weather: composeWeather(ctx, ms, floor, active, useOverrides),
    season: seasonAt(ms),
    holidays,
  };
}

/**
 * 這一刻、這一層的快照：`{ v, ms, floor, weather, season, holidays }`。
 * `options`：`towerSeed`（預設 1）、`config`（這一層的設定，見 checkConfig）、
 * `overrides`（暫時的覆寫）、`holidayTable`（節日表）、`dayOf`（原樣轉給節日模組）。
 */
export function composeSnapshot(ms, floor, options) {
  checkMs(ms, 'ms');
  checkFloor(floor);
  return snapshotWith(prepare(options), ms, floor, true);
}

/**
 * [fromMs, toMs) 內天氣的段落，每段 `{ kind, intensity, source, startMs, endMs }`，頭尾相接。
 * 規則和 composeSnapshot 一樣（同一刻去問，答案相同），但覆寫不算進預報。
 * 頭尾的段落會裁到 fromMs 和 toMs；相鄰的段落就算種類相同也不合併，
 * 這樣每一段的結束剛好是 composeSnapshot 回報的 untilMs。
 */
export function forecast(fromMs, toMs, floor, options) {
  checkMs(fromMs, 'fromMs');
  checkMs(toMs, 'toMs');
  if (toMs < fromMs) throw new RangeError(`toMs 不能比 fromMs 早，收到 ${fromMs} 到 ${toMs}`);
  checkFloor(floor);
  const ctx = prepare(options);
  const out = [];
  for (let t = fromMs; t < toMs;) {
    const { weather } = snapshotWith(ctx, t, floor, false);
    const end = Math.min(toMs, weather.untilMs ?? toMs);
    out.push({ kind: weather.kind, shown: weather.shown, intensity: weather.intensity, source: weather.source, startMs: t, endMs: end });
    t = end;
  }
  return out;
}
