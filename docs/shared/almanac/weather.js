// 天氣排程：用塔內時間（UTC+9）加上固定的種子，算出晴、雨、雷雨和閃電。
//
// 只吃毫秒數，不用 Date 的本地時間方法、不讀時區和語系、不用 Math.random()，
// 也不碰畫面。所以同一時刻、同一層，每台電腦算出來的結果都一樣，不需要伺服器。
//
// 做法：以塔的 0 時為界切成一塊 24 小時，每一塊用「種子＋區塊編號」的雜湊自己產生
// 一串晴雨段落。要知道任何時刻的天氣，只要算那一塊，跳到哪一天都一樣快。
// 雨可能剛好在塔的午夜開始或停，這靠畫面端的淡入淡出接起來。
import {
  AINCRAD_LAUNCH_MS,
  hash01,
  mulberry32,
  jstMidnight,
  sunEclipticLonDeg,
} from '../sky/sky-core.js';

const SEC_MS = 1000;
const DAY_SEC = 86400;
const DAY_MS = DAY_SEC * SEC_MS;
// 區塊編號從開服那天塔的 0 時起算（開服日是第 0 塊，之前的日子是負的）
export const LAUNCH_DAY_MS = jstMidnight(AINCRAD_LAUNCH_MS);

const freeze = (c) => Object.freeze({ ...c, wetMinutes: Object.freeze([...c.wetMinutes]) });

/** 不分季節時的預設氣候：長期約 90% 晴、9% 雨、1% 雷雨。 */
export const DEFAULT_CLIMATE = freeze({ wetShare: 0.10, wetMinutes: [6, 25], stormShare: 0.10 });

/** 塔的五季氣候（北緯 35° 的溫帶季風）。下雨或下雪由樓層另外決定怎麼畫。 */
export const TOWER_CLIMATE = Object.freeze({
  spring: freeze({ wetShare: 0.12, wetMinutes: [6, 25], stormShare: 0.05 }),
  plum: freeze({ wetShare: 0.60, wetMinutes: [30, 120], stormShare: 0.30 }),
  summer: freeze({ wetShare: 0.05, wetMinutes: [6, 25], stormShare: 0.50 }),
  autumn: freeze({ wetShare: 0.10, wetMinutes: [6, 25], stormShare: 0.08 }),
  winter: freeze({ wetShare: 0.08, wetMinutes: [10, 40], stormShare: 0.00 }),
});

// ─── 檢查輸入 ─────────────────────────────────────────────────────────────────

const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));

function checkMs(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new TypeError(`${name} 要是有限的毫秒數，收到 ${show(v)}`);
  }
}

function checkSeed(seed) {
  if (!Number.isInteger(seed)) throw new TypeError(`seed 要是整數，收到 ${show(seed)}`);
}

function checkShare(v, name) {
  if (typeof v !== 'number' || Number.isNaN(v)) {
    throw new TypeError(`${name} 要是 0 到 1 之間的數字，收到 ${show(v)}`);
  }
  if (v < 0 || v > 1) throw new RangeError(`${name} 要在 0 到 1 之間，收到 ${v}`);
}

function checkClimate(c) {
  if (c === null || typeof c !== 'object') {
    throw new TypeError(`climate 要是參數物件或函式，收到 ${show(c)}`);
  }
  checkShare(c.wetShare, 'wetShare');
  checkShare(c.stormShare, 'stormShare');
  const m = c.wetMinutes;
  if (!Array.isArray(m) || m.length !== 2) {
    throw new TypeError(`wetMinutes 要是 [最短, 最長] 兩個數字，收到 ${show(m)}`);
  }
  for (const x of m) {
    if (typeof x !== 'number' || !Number.isFinite(x)) {
      throw new TypeError(`wetMinutes 要是兩個有限的數字，收到 ${show(m)}`);
    }
    if (x <= 0) throw new RangeError(`wetMinutes 要是兩個正數（分鐘），收到 [${m}]`);
  }
  if (m[0] > m[1]) throw new RangeError(`wetMinutes 的最短不能大於最長，收到 [${m}]`);
  return c;
}

// climate 可以是固定的參數物件，也可以是 (那一天塔的 0 時) => 參數物件
function resolveClimate(climate, dayMs) {
  if (typeof climate === 'function') {
    const c = climate(dayMs);
    if (c === null || typeof c !== 'object') {
      throw new TypeError(`climate 函式要回傳參數物件，收到 ${show(c)}`);
    }
    return checkClimate(c);
  }
  return checkClimate(climate);
}

// ─── 季節 ─────────────────────────────────────────────────────────────────────

const round4 = (x) => Math.round(x * 1e4) / 1e4;

// 依太陽黃經分季：立春 315°、芒種 75°、小暑 105°、立秋 135°、立冬 225°
function seasonOfLon(lon) {
  if (lon >= 315 || lon < 75) return 'spring';
  if (lon < 105) return 'plum';
  if (lon < 135) return 'summer';
  if (lon < 225) return 'autumn';
  return 'winter';
}

// 節氣那天塔的 0 時就換季，所以一天的季節看「那天結束時」的太陽黃經：
// 節氣落在這天裡，這天整天都算新的一季。
function seasonOfDay(dayMs) {
  return seasonOfLon(sunEclipticLonDeg(dayMs + DAY_MS));
}

/** 那一刻所在的塔的日子屬於哪一季：'spring'、'plum'、'summer'、'autumn' 或 'winter'。 */
export function seasonAt(ms) {
  checkMs(ms, 'ms');
  return seasonOfDay(jstMidnight(ms));
}

const FADE_DAYS = 3;

/**
 * 那一天用的氣候參數 `{ season, wetShare, wetMinutes, stormShare }`。
 * 換季的前後各 3 天，參數從一季線性走到下一季。每天只算一次、取到小數 4 位，
 * 避免不同瀏覽器的浮點誤差讓段落差一秒。
 */
export function climateAt(ms, table = TOWER_CLIMATE) {
  checkMs(ms, 'ms');
  const dayMs = jstMidnight(ms);
  const seasons = [];
  for (let k = -FADE_DAYS; k <= FADE_DAYS; k++) seasons.push(seasonOfDay(dayMs + k * DAY_MS));
  const season = seasons[FADE_DAYS];
  const pick = (name) => {
    const c = table?.[name];
    if (!c) throw new TypeError(`季節表缺少 ${name} 的參數`);
    return c;
  };
  const before = seasons[0];
  const after = seasons[2 * FADE_DAYS];
  if (before === after) {
    const c = pick(season);
    return { season, wetShare: round4(c.wetShare), wetMinutes: c.wetMinutes.map(round4), stormShare: round4(c.stormShare) };
  }
  // 視窗裡換季的那一天（新的一季的第一天）離今天幾天：0 表示今天就是換季日
  let k = -FADE_DAYS + 1;
  while (k <= FADE_DAYS && seasons[k + FADE_DAYS] === seasons[k + FADE_DAYS - 1]) k++;
  const t = (FADE_DAYS - k) / (2 * FADE_DAYS);
  const a = pick(before);
  const b = pick(after);
  const mix = (x, y) => round4(x + (y - x) * t);
  return {
    season,
    wetShare: mix(a.wetShare, b.wetShare),
    wetMinutes: [mix(a.wetMinutes[0], b.wetMinutes[0]), mix(a.wetMinutes[1], b.wetMinutes[1])],
    stormShare: mix(a.stormShare, b.stormShare),
  };
}

// ─── 種子 ─────────────────────────────────────────────────────────────────────

/** 這一層的種子（整數）。預設每層不同；想讓全塔下同一場雨，各層用同一個種子就好。 */
export function seedFor(towerSeed, floor) {
  if (!Number.isInteger(towerSeed)) throw new TypeError(`towerSeed 要是整數，收到 ${show(towerSeed)}`);
  if (!Number.isInteger(floor)) throw new TypeError(`floor 要是整數，收到 ${show(floor)}`);
  return (hash01(towerSeed, floor) * 4294967296) >>> 0;
}

// ─── 一塊 24 小時的晴雨段落 ───────────────────────────────────────────────────

// 產生那一天（塔的 0 時是 dayMs）的所有段落，頭尾相接剛好填滿 24 小時。
// 亂數的抽取順序是固定的：改順序或多抽一次，所有人的天氣都會跟著變。
function buildBlock(dayMs, climate, seed) {
  const index = Math.round((dayMs - LAUNCH_DAY_MS) / DAY_MS);
  const rng = mulberry32((hash01(seed, index) * 4294967296) >>> 0);
  const { wetShare, wetMinutes: [wetLo, wetHi], stormShare } = climate;
  // 乾的平均長度由占比推出來：平均乾 ＝ 平均濕 ×（1 − 占比）÷ 占比，每段取平均的 0.3～1.7 倍
  const dryMean = wetShare > 0 ? ((wetLo + wetHi) / 2) * (1 - wetShare) / wetShare : 0;

  // 每一塊獨立，開頭是乾是濕依占比抽，不固定從晴開始，否則塔的 0 時前後會偏晴
  let wet = wetShare >= 1 ? true : wetShare <= 0 ? false : rng() < wetShare;
  const spells = [];
  let t = 0;
  let first = true;
  while (t < DAY_SEC) {
    let lengthSec = DAY_SEC;
    if (wetShare > 0) {
      const lo = wet ? wetLo : 0.3 * dryMean;
      const hi = wet ? wetHi : 1.7 * dryMean;
      let minutes;
      if (first) {
        // 第一段是「從中途看起」：先照段落被看到的機率（長的段落比較容易被看到）抽一個長度，
        // 再乘 0～1 的隨機數，取剩下的部分。這樣塔的每個小時濕的占比才會都接近設定值
        const u = rng();
        minutes = Math.sqrt(lo * lo + u * (hi * hi - lo * lo)) * rng();
      } else {
        minutes = lo + rng() * (hi - lo);
      }
      lengthSec = Math.max(1, Math.round(minutes * 60));
    }

    let kind = 'clear';
    let intensity = 0;
    if (wet) {
      if (rng() < stormShare) {
        kind = 'storm';
        intensity = round4(0.7 + 0.3 * rng());
      } else {
        kind = 'rain';
        intensity = round4(0.35 + 0.45 * rng());
      }
    }
    const fadeS = 60 + Math.floor(rng() * 61);

    const end = Math.min(DAY_SEC, t + lengthSec);
    spells.push({ kind, intensity, fadeS, startMs: dayMs + t * SEC_MS, endMs: dayMs + end * SEC_MS });
    t = end;
    first = false;
    // 占比是 1 時整塊都是濕：一段濕接一段濕，不插入乾的
    if (wetShare < 1) wet = !wet;
  }
  return spells;
}

/**
 * 這段時間 [fromMs, toMs) 內的段落，照時間排好、頭尾相接，每段
 * `{ kind, intensity, fadeS, startMs, endMs }`。
 * 和這段時間有重疊的段落都會回傳，頭尾的段落不裁剪，所以 startMs、endMs 永遠是那一段真正的起訖。
 * `climate` 是參數物件，或 (那一天塔的 0 時) => 參數物件 的函式；預設用 climateAt。
 */
export function weatherSpells(fromMs, toMs, climate = climateAt, seed) {
  checkMs(fromMs, 'fromMs');
  checkMs(toMs, 'toMs');
  if (toMs < fromMs) throw new RangeError(`toMs 不能比 fromMs 早，收到 ${fromMs} 到 ${toMs}`);
  checkSeed(seed);
  const out = [];
  if (toMs === fromMs) return out;
  for (let day = jstMidnight(fromMs); day < toMs; day += DAY_MS) {
    const c = resolveClimate(climate, day);
    for (const s of buildBlock(day, c, seed)) {
      if (s.endMs > fromMs && s.startMs < toMs) out.push(s);
    }
  }
  return out;
}

/** 那一刻所在的段落，多帶 `untilMs`（＝這一段的 endMs，下次天氣預定改變的時刻）。 */
export function weatherAt(ms, climate = climateAt, seed) {
  checkMs(ms, 'ms');
  checkSeed(seed);
  const day = jstMidnight(ms);
  const c = resolveClimate(climate, day);
  const s = buildBlock(day, c, seed).find((x) => x.startMs <= ms && ms < x.endMs);
  return { ...s, untilMs: s.endMs };
}

// ─── 閃電 ─────────────────────────────────────────────────────────────────────

// 每一秒有 15% 的機會是「候選」；一道閃電要求前面 3 秒都不是候選，這樣任兩道至少隔 4 秒，
// 平均約 11 秒一道。這個規則只看那一秒前後的雜湊，不看從哪裡開始查、也不看段落邊界，
// 所以分幾段查和一次查的結果一樣，連續的雷雨段落交界也不會擠在一起。
const FLASH_CHANCE = 0.15;
const SALT_FLASH = 0x4c1f7a35;
const SALT_BRIGHT = 0x2b9d51e7;
const SALT_DIST = 0x7e3c0a69;

/**
 * 這段時間 [fromMs, toMs) 內的閃電，每筆 `{ ms, brightness, distanceM }`，由早到晚。
 * 只出現在雷雨的段落裡；`ms` 是整秒；亮度 0～1，距離單位是公尺。
 */
export function lightningBetween(fromMs, toMs, climate = climateAt, seed) {
  const out = [];
  for (const s of weatherSpells(fromMs, toMs, climate, seed)) {
    if (s.kind !== 'storm') continue;
    const from = Math.max(s.startMs, fromMs);
    const to = Math.min(s.endMs, toMs);
    // 用塔的秒數（從開服起算）當雜湊的輸入
    let sec = Math.ceil((from - AINCRAD_LAUNCH_MS) / SEC_MS);
    const isCandidate = (n) => hash01(seed ^ SALT_FLASH, n) < FLASH_CHANCE;
    let c1 = isCandidate(sec - 1);
    let c2 = isCandidate(sec - 2);
    let c3 = isCandidate(sec - 3);
    for (; AINCRAD_LAUNCH_MS + sec * SEC_MS < to; sec++) {
      const c0 = isCandidate(sec);
      if (c0 && !c1 && !c2 && !c3) {
        const h = hash01(seed ^ SALT_DIST, sec);
        out.push({
          ms: AINCRAD_LAUNCH_MS + sec * SEC_MS,
          brightness: round4(0.3 + 0.7 * hash01(seed ^ SALT_BRIGHT, sec)),
          // 近的雷比遠的雷常見
          distanceM: Math.round(300 + 5700 * h * h),
        });
      }
      c3 = c2;
      c2 = c1;
      c1 = c0;
    }
  }
  return out;
}
