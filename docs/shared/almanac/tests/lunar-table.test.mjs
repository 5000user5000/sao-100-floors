// 農曆對照表的檢查。只用 Node 內建測試，不開瀏覽器。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = () => import('../lunar-table.js');

const DAY = 86400000;
// 原始資料檔不在這個 repo 裡。有的話用環境變數 LUNAR_SOURCE_JSON 指過去，就會逐筆對照；
// 沒有設，或讀不到，對照那幾項略過
const SOURCE_JSON = process.env.LUNAR_SOURCE_JSON;
const readSource = () => {
  if (!SOURCE_JSON) return null;
  try { return JSON.parse(readFileSync(SOURCE_JSON, 'utf8')); } catch { return null; }
};
// 某個日期的 0 時，用 UTC、JST 兩種方式各給一個
const utcDay = (y, m, d) => Date.UTC(y, m - 1, d);
const jstDay = (y, m, d) => Date.UTC(y, m - 1, d) - 9 * 3600000;

test('資料和來源檔逐筆相同', async (t) => {
  const src = readSource();
  if (!src) { t.skip('讀不到來源檔'); return; }
  const { LUNAR_YEARS } = await load();
  assert.equal(LUNAR_YEARS.length, src.years.length);
  for (let i = 0; i < src.years.length; i++) {
    assert.deepEqual({ ...LUNAR_YEARS[i] }, src.years[i], `第 ${i} 筆（${src.years[i].year}）`);
  }
});

test('清明的對照日期和來源檔相同', async (t) => {
  const src = readSource();
  if (!src) { t.skip('讀不到來源檔'); return; }
  const { QINGMING_DATES } = await load();
  assert.deepEqual([...QINGMING_DATES], src.qingming);
});

test('資料是凍結的，涵蓋 2026 到 2040 年', async () => {
  const { LUNAR_YEARS } = await load();
  assert.ok(Object.isFrozen(LUNAR_YEARS));
  for (const y of LUNAR_YEARS) assert.ok(Object.isFrozen(y), `${y.year} 沒凍結`);
  assert.equal(LUNAR_YEARS[0].year, 2026);
  assert.equal(LUNAR_YEARS.at(-1).year, 2040);
  assert.equal(LUNAR_YEARS.length, 15);
});

test('正月初一和除夕', async () => {
  const { lunarDateOf } = await load();
  assert.deepEqual(lunarDateOf(utcDay(2026, 2, 17)),
    { year: 2026, month: 1, day: 1, leap: false, lastDayOfYear: false });
  assert.deepEqual(lunarDateOf(jstDay(2026, 2, 17)),
    { year: 2026, month: 1, day: 1, leap: false, lastDayOfYear: false });
  // 2027 年春節是 2/6，前一天是 2026 年的最後一天
  const eve = lunarDateOf(jstDay(2027, 2, 5));
  assert.equal(eve.year, 2026);
  assert.equal(eve.month, 12);
  assert.equal(eve.lastDayOfYear, true);
  assert.equal(lunarDateOf(jstDay(2027, 2, 6)).lastDayOfYear, false);
});

test('閏月：標成 leap，月份是被重複的那個月', async () => {
  const { lunarDateOf } = await load();
  // 2028 年閏 5 月：months 前五位是 1,1,1,0,1，所以 5 月有 30 天，閏 5 月接在後面（29 天）
  // 2028-01-26 起算，前四個月 30+30+30+29 = 119 天，5 月初一是 2028-05-24
  const m5 = lunarDateOf(utcDay(2028, 5, 24));
  assert.deepEqual(m5, { year: 2028, month: 5, day: 1, leap: false, lastDayOfYear: false });
  const m5last = lunarDateOf(utcDay(2028, 6, 22));
  assert.deepEqual(m5last, { year: 2028, month: 5, day: 30, leap: false, lastDayOfYear: false });
  // 閏 5 月初一 = 5/24 + 30 天 = 6/23
  const leap1 = lunarDateOf(utcDay(2028, 6, 23));
  assert.deepEqual(leap1, { year: 2028, month: 5, day: 1, leap: true, lastDayOfYear: false });
  // 閏 5 月 29 天，下一天是 6 月初一
  assert.deepEqual(lunarDateOf(utcDay(2028, 7, 21)),
    { year: 2028, month: 5, day: 29, leap: true, lastDayOfYear: false });
  assert.deepEqual(lunarDateOf(utcDay(2028, 7, 22)),
    { year: 2028, month: 6, day: 1, leap: false, lastDayOfYear: false });
});

test('每一天都接得起來，總共 185 個月', async () => {
  const { lunarDateOf, LUNAR_YEARS } = await load();
  let prev = null;
  let days = 0;
  const months = new Set();
  const from = utcDay(2026, 2, 17);
  const to = utcDay(2041, 1, 31);
  for (let ms = from; ms <= to; ms += DAY) {
    const cur = lunarDateOf(ms);
    assert.ok(cur, `${new Date(ms).toISOString()} 查不到`);
    months.add(`${cur.year}-${cur.month}-${cur.leap}`);
    if (prev) {
      if (cur.day === prev.day + 1) {
        assert.deepEqual([cur.year, cur.month, cur.leap], [prev.year, prev.month, prev.leap]);
      } else {
        assert.equal(cur.day, 1);
        assert.ok(prev.day === 29 || prev.day === 30);
        // 換月：同一年月份加一（閏月前後不算），或換年
        if (cur.year === prev.year) {
          const sameMonthLeap = !prev.leap && cur.leap && cur.month === prev.month;
          assert.ok(sameMonthLeap || cur.month === prev.month + 1, '月份順序不對');
        } else {
          assert.equal(cur.year, prev.year + 1);
          assert.equal(prev.lastDayOfYear, true);
        }
      }
    }
    prev = cur;
    days++;
  }
  assert.equal(months.size, 15 * 12 + LUNAR_YEARS.filter((y) => y.leap).length);
  assert.equal(months.size, 185);
  assert.equal(prev.lastDayOfYear, true);
  assert.ok(days > 5000);
});

test('超出範圍回傳 null', async () => {
  const { lunarDateOf } = await load();
  assert.equal(lunarDateOf(utcDay(2026, 2, 16)), null);
  assert.equal(lunarDateOf(utcDay(2041, 2, 1)), null);
  assert.equal(lunarDateOf(utcDay(2000, 1, 1)), null);
  assert.equal(lunarDateOf(Number.NaN), null);
});

test('日期用 0 時所在的那一天：UTC 和 JST 的 0 時結果一樣', async () => {
  const { lunarDateOf } = await load();
  for (const [y, m, d] of [[2026, 9, 25], [2030, 2, 3], [2036, 7, 1], [2040, 12, 31]]) {
    assert.deepEqual(lunarDateOf(utcDay(y, m, d)), lunarDateOf(jstDay(y, m, d)), `${y}-${m}-${d}`);
  }
});

// 共用天空如果自己帶了一份春節日期表（放煙火用），兩邊的日期要一樣。天空還沒有這份表時略過
test('共用天空的春節日期表和這裡的正月初一逐年相同', async (t) => {
  let sky;
  try { sky = await import('../../sky/sky-core.js'); } catch { sky = null; }
  const table = sky?.LUNAR_NEW_YEAR;
  if (!table || typeof table !== 'object') { t.skip('共用天空沒有春節日期表'); return; }
  const { LUNAR_YEARS } = await load();
  const mine = new Map(LUNAR_YEARS.map((y) => [y.year, y.newYear]));
  const years = Object.keys(table);
  assert.ok(years.length > 0, '共用天空的春節日期表是空的');
  for (const key of years) {
    const year = Number(key);
    assert.ok(mine.has(year), `共用天空有 ${key} 年，這裡的對照表沒有`);
    const [m, d] = table[key];
    const text = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    assert.equal(text, mine.get(year), `${key} 年的正月初一兩邊不一樣`);
  }
});
