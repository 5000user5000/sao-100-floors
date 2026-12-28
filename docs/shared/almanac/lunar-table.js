// 農曆對照表（2026～2040 年）和查詢。
//
// 出處：Hong Kong Observatory, Gregorian-Lunar Calendar Conversion Table (yearly text files T2026c.txt to T2041c.txt)
// 網址：https://www.hko.gov.hk/tc/gts/time/conversion1_text.htm
// 讀取日期：2026-12-21
//
// 資料格式：
//   newYear = 正月初一的國曆日期。
//   months  = 每個農曆月一個數字，依順序排列，閏月接在被重複的那個月後面；1 = 30 天，0 = 29 天。
//   leap    = 被重複的那個月的月份，0 = 這年沒有閏月。
//
// 農曆一定要查表，不用天文算式推算：新月離午夜只差幾十分鐘時，差一兩分鐘或換一個時區換日，
// 整個月就會差一天。
// 每一年的長度由自己的 months 決定，所以 2040 年的最後一天（除夕）也查得到；
// 2041 年以後沒有資料，回傳 null。

const DAY_MS = 86400000;
const HALF_DAY_MS = 43200000;

export const LUNAR_TABLE_INFO = Object.freeze({
  source: 'Hong Kong Observatory, Gregorian-Lunar Calendar Conversion Table (yearly text files T2026c.txt to T2041c.txt)',
  sourceUrl: 'https://www.hko.gov.hk/tc/gts/time/conversion1_text.htm',
  readOn: '2026-12-21',
});

const YEARS = [
  { year: 2026, newYear: '2026-02-17', months: '101001001110', leap: 0 },
  { year: 2027, newYear: '2027-02-06', months: '110100100110', leap: 0 },
  { year: 2028, newYear: '2028-01-26', months: '1110100100110', leap: 5 },
  { year: 2029, newYear: '2029-02-13', months: '110101010011', leap: 0 },
  { year: 2030, newYear: '2030-02-03', months: '010110101010', leap: 0 },
  { year: 2031, newYear: '2031-01-23', months: '0110101101010', leap: 3 },
  { year: 2032, newYear: '2032-02-11', months: '100101101101', leap: 0 },
  { year: 2033, newYear: '2033-01-31', months: '0100101011101', leap: 11 },
  { year: 2034, newYear: '2034-02-19', months: '010010101101', leap: 0 },
  { year: 2035, newYear: '2035-02-08', months: '101001001101', leap: 0 },
  { year: 2036, newYear: '2036-01-28', months: '1101001001011', leap: 6 },
  { year: 2037, newYear: '2037-02-15', months: '110100100101', leap: 0 },
  { year: 2038, newYear: '2038-02-04', months: '110101010010', leap: 0 },
  { year: 2039, newYear: '2039-01-24', months: '1101101010100', leap: 5 },
  { year: 2040, newYear: '2040-02-12', months: '101101011010', leap: 0 },
];

// 清明的國曆日期，用來對照節氣的計算結果
const QINGMING = ['2026-04-05', '2027-04-05', '2028-04-04', '2029-04-04', '2030-04-05', '2031-04-05', '2032-04-04', '2033-04-04', '2034-04-05', '2035-04-05', '2036-04-04', '2037-04-04', '2038-04-05', '2039-04-05', '2040-04-04'];

export const LUNAR_YEARS = Object.freeze(YEARS.map((y) => Object.freeze({ ...y })));
export const QINGMING_DATES = Object.freeze([...QINGMING]);

// 「某一天」用它在 UTC 日曆上的日期編號表示（自 1970-01-01 起的天數）。
// 呼叫的人給的是某個時區的 0 時；加半天再取 UTC 的日期，就是那個時區的日期，
// 時差在 UTC−11 到 UTC+12 之間都成立（UTC−12 以下、UTC+12 以上會差一天），塔用的 JST 是 UTC+9。
const dayNumber = (dayMs) => Math.floor((dayMs + HALF_DAY_MS) / DAY_MS);
const parseDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

// 預先算好每一年每個月的起始日編號和天數
const BUILT = LUNAR_YEARS.map((y) => {
  const months = [];
  let start = parseDate(y.newYear);
  let number = 1;
  for (let i = 0; i < y.months.length; i++) {
    // 閏月出現在 leap 那個月的後面一格
    const isLeap = y.leap > 0 && i === y.leap;
    const month = isLeap ? y.leap : number;
    const length = y.months[i] === '1' ? 30 : 29;
    months.push({ month, leap: isLeap, start, length });
    start += length;
    if (!isLeap) number++;
  }
  return { year: y.year, start: parseDate(y.newYear), end: start, months };
});

/**
 * 某一天的農曆日期。
 * @param {number} dayMs 某一天 0 時的毫秒數（哪個時區的 0 時由呼叫的人決定）
 * @returns {{year:number, month:number, day:number, leap:boolean, lastDayOfYear:boolean}|null} 超出表的範圍回傳 null
 */
export function lunarDateOf(dayMs) {
  if (!Number.isFinite(dayMs)) return null;
  const n = dayNumber(dayMs);
  const y = BUILT.find((b) => n >= b.start && n < b.end);
  if (!y) return null;
  const m = y.months.find((x) => n >= x.start && n < x.start + x.length);
  return {
    year: y.year,
    month: m.month,
    day: n - m.start + 1,
    leap: m.leap,
    lastDayOfYear: n === y.end - 1,
  };
}

/**
 * 某年某月某日（正常月，不是閏月）的國曆日期，用 UTC 0 時的毫秒數表示。
 * 年份不在表裡、月份不存在、或那個月沒有這一天（例如 29 天的月份沒有 30 日）時回傳 null。
 */
export function lunarToDayMs(year, month, day) {
  const y = BUILT.find((b) => b.year === year);
  if (!y) return null;
  const m = y.months.find((x) => x.month === month && !x.leap);
  if (!m || !Number.isInteger(day) || day < 1 || day > m.length) return null;
  return (m.start + day - 1) * DAY_MS;
}

/** 這一年農曆正月初一的國曆日期（UTC 0 時的毫秒數）；年份不在表裡回傳 null。 */
export function lunarNewYearMs(year) {
  const y = BUILT.find((b) => b.year === year);
  return y ? y.start * DAY_MS : null;
}

/** 表裡有資料的年份範圍。 */
export const LUNAR_FIRST_YEAR = LUNAR_YEARS[0].year;
export const LUNAR_LAST_YEAR = LUNAR_YEARS[LUNAR_YEARS.length - 1].year;
