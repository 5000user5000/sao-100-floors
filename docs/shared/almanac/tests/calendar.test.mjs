// 節日日曆的檢查。只用 Node 內建測試，不開瀏覽器。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CAL_URL = new URL('../calendar.js', import.meta.url);
const load = () => import('../calendar.js');

const H = 3600000;
const DAY = 24 * H;
const jst = (y, m, d, h = 0, min = 0) => Date.UTC(y, m - 1, d, h, min) - 9 * H;
// 塔的日期（月/日），測試用
const jstMD = (ms) => {
  const d = new Date(ms + 9 * H);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
};
const addDays = (y, md, n) => {
  const [m, d] = md.split('/').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d) + n * DAY);
  return `${x.getUTCMonth() + 1}/${x.getUTCDate()}`;
};
// 這一年裡某個節日開始的那一刻
const startOf = async (id, year) => {
  const { holidaysBetween } = await load();
  const list = holidaysBetween(jst(year, 1, 1), jst(year, 12, 31, 23, 59)).filter((h) => h.id === id);
  assert.equal(list.length, 1, `${year} 年 ${id} 應該剛好一次，實際 ${list.length}`);
  return list[0].startMs;
};

// 設計文件第 4.2 節的表：[年, 除夕, 春節, 清明, 端午, 七夕, 中秋, 閏月]
const TABLE = [
  [2026, '2/16', '2/17', '4/5', '6/19', '8/19', '9/25', null],
  [2027, '2/5', '2/6', '4/5', '6/9', '8/8', '9/15', null],
  [2028, '1/25', '1/26', '4/4', '5/28', '8/26', '10/3', 5],
  [2029, '2/12', '2/13', '4/4', '6/16', '8/16', '9/22', null],
  [2030, '2/2', '2/3', '4/5', '6/5', '8/5', '9/12', null],
  [2031, '1/22', '1/23', '4/5', '6/24', '8/24', '10/1', 3],
  [2032, '2/10', '2/11', '4/4', '6/12', '8/12', '9/19', null],
  [2033, '1/30', '1/31', '4/4', '6/1', '8/1', '9/8', 11],
  [2034, '2/18', '2/19', '4/5', '6/20', '8/20', '9/27', null],
  [2035, '2/7', '2/8', '4/5', '6/10', '8/10', '9/16', null],
  [2036, '1/27', '1/28', '4/4', '5/30', '8/28', '10/4', 6],
  [2037, '2/14', '2/15', '4/4', '6/18', '8/17', '9/24', null],
  [2038, '2/3', '2/4', '4/5', '6/7', '8/7', '9/13', null],
  [2039, '1/23', '1/24', '4/5', '5/27', '8/26', '10/2', 5],
  [2040, '2/11', '2/12', '4/4', '6/14', '8/14', '9/20', null],
];

test('2026 到 2040 年：除夕、春節、清明、端午、七夕、中秋的日期和設計文件的表相符', async () => {
  for (const [year, eve, newYear, qingming, dragon, qixi, mid] of TABLE) {
    const lny = await startOf('lunar-new-year', year);
    assert.equal(jstMD(lny), eve, `${year} 除夕`);
    assert.equal(addDays(year, jstMD(lny), 1), newYear, `${year} 春節`);
    assert.equal(jstMD(await startOf('qingming', year)), qingming, `${year} 清明`);
    assert.equal(jstMD(await startOf('dragon-boat', year)), dragon, `${year} 端午`);
    assert.equal(jstMD(await startOf('qixi', year)), qixi, `${year} 七夕`);
    assert.equal(jstMD(await startOf('mid-autumn', year)), mid, `${year} 中秋`);
  }
});

test('清明和來源檔的清明日期相同', async () => {
  const { QINGMING_DATES } = await import('../lunar-table.js');
  for (const s of QINGMING_DATES) {
    const year = Number(s.slice(0, 4));
    assert.equal(jstMD(await startOf('qingming', year)), `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`, s);
  }
});

test('閏月那年，節日落在正常的月份，不落在閏月', async () => {
  const { holidaysBetween } = await load();
  const { lunarDateOf } = await import('../lunar-table.js');
  const leapYears = TABLE.filter((r) => r[7]);
  assert.deepEqual(leapYears.map((r) => r[0]), [2028, 2031, 2033, 2036, 2039]);
  for (const [year, , , , , , , leapMonth] of leapYears) {
    // 自訂節日：閏月的月份初一和十五
    const table = [
      { id: 'a', date: { lunar: [leapMonth, 1] } },
      { id: 'b', date: { lunar: [leapMonth, 15] } },
    ];
    const got = holidaysBetween(jst(year, 1, 1), jst(year, 12, 31, 23, 59), { table });
    assert.equal(got.length, 2, `${year}`);
    for (const h of got) {
      // 起始那一天用 UTC 的 0 時問農曆表：必須是正常月，不是閏月
      const d = new Date(h.startMs + 9 * H);
      const lunar = lunarDateOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      assert.equal(lunar.leap, false, `${year} ${h.id} 落在閏月`);
      assert.equal(lunar.month, leapMonth);
      assert.equal(lunar.day, h.id === 'a' ? 1 : 15);
    }
  }
  // 預設的端午在 2028、2039 年也是正常的 5 月
  assert.equal(jstMD(await startOf('dragon-boat', 2028)), '5/28');
  assert.equal(jstMD(await startOf('dragon-boat', 2039)), '5/27');
});

test('起訖時刻：從節日當天的塔內 0 時，到節日最後一天的隔天 24 時（只往後加一天）', async () => {
  const { holidaysAt, holidaysBetween } = await load();
  const ids = (ms) => holidaysAt(ms).map((h) => h.id);
  const one = (id, y) => holidaysBetween(jst(y, 1, 1), jst(y, 12, 31, 23, 59)).find((h) => h.id === id);

  // 中秋：9/25 當天，延到 9/26 的 24 時（也就是 9/27 的 0 時）
  const mid = one('mid-autumn', 2026);
  assert.equal(mid.startMs, jst(2026, 9, 25));
  assert.equal(mid.endMs, jst(2026, 9, 27));
  assert.equal(mid.coreEndMs, jst(2026, 9, 26), '節日本身只有 9/25 一天');
  assert.ok(!ids(mid.startMs - 1).includes('mid-autumn'));
  assert.ok(ids(mid.startMs).includes('mid-autumn'));
  assert.ok(ids(jst(2026, 9, 26, 20)).includes('mid-autumn'), '隔天晚上還在');
  assert.ok(ids(mid.endMs - 1).includes('mid-autumn'));
  assert.ok(!ids(mid.endMs).includes('mid-autumn'));

  // 聖誕：12/24、12/25 兩天，延到 12/26 的 24 時
  const xmas = one('christmas', 2026);
  assert.equal(xmas.startMs, jst(2026, 12, 24));
  assert.equal(xmas.coreEndMs, jst(2026, 12, 26));
  assert.equal(xmas.endMs, jst(2026, 12, 27));

  // 萬聖節：10/31 一天，延到 11/1 的 24 時
  const hw = one('halloween', 2026);
  assert.equal(hw.startMs, jst(2026, 10, 31));
  assert.equal(hw.coreEndMs, jst(2026, 11, 1));
  assert.equal(hw.endMs, jst(2026, 11, 2));

  // 清明：節日本身 2 天，延 1 天，合計還是 3 天（和以前一樣）
  const qm = one('qingming', 2026);
  assert.equal(qm.startMs, jst(2026, 4, 5));
  assert.equal(qm.coreEndMs, jst(2026, 4, 7));
  assert.equal(qm.endMs, jst(2026, 4, 8));

  // 七夕
  const qx = one('qixi', 2026);
  assert.equal(qx.startMs, jst(2026, 8, 19));
  assert.equal(qx.endMs, jst(2026, 8, 21));

  // 愚人節：4/1 一天，延到 4/2 的 24 時
  const af = one('april-fools', 2026);
  assert.equal(af.startMs, jst(2026, 4, 1));
  assert.equal(af.coreEndMs, jst(2026, 4, 2));
  assert.equal(af.endMs, jst(2026, 4, 3));

  // 除夕、春節：兩天，延到初二的 24 時
  const lny = one('lunar-new-year', 2026);
  assert.equal(lny.startMs, jst(2026, 2, 16));
  assert.equal(lny.coreEndMs, jst(2026, 2, 18));
  assert.equal(lny.endMs, jst(2026, 2, 19));

  // 端午：一天，延 1 天
  const db = one('dragon-boat', 2026);
  assert.equal(db.startMs, jst(2026, 6, 19));
  assert.equal(db.endMs, jst(2026, 6, 21));
});

test('回傳的欄位和 occurrence', async () => {
  const { holidaysAt } = await load();
  const [xmas] = holidaysAt(jst(2026, 12, 24, 12));
  assert.deepEqual(Object.keys(xmas).sort(),
    ['climate', 'coreEndMs', 'endMs', 'id', 'occurrence', 'priority', 'shuffle', 'sky', 'startMs', 'tags', 'weather'].sort());
  assert.equal(xmas.id, 'christmas');
  assert.equal(xmas.occurrence, 'christmas@2026');
  assert.deepEqual({ ...xmas.weather }, { kind: 'snow', intensity: 0.6 });
  assert.equal(xmas.climate, null);
  assert.equal(xmas.shuffle, null);
  assert.equal(xmas.sky, null);
  assert.ok(Array.isArray(xmas.tags));

  const [mid] = holidaysAt(jst(2026, 9, 25, 20));
  assert.equal(mid.occurrence, 'mid-autumn@2026');
  assert.deepEqual({ ...mid.sky }, { moonTint: 0xffe2b0 });

  const [hw] = holidaysAt(jst(2026, 10, 31, 20));
  assert.equal(hw.id, 'halloween');
  assert.ok(hw.climate && hw.weather === null);

  assert.deepEqual(holidaysAt(jst(2026, 7, 10)), []);
});

test('跨年：12/31 開始的節日在 1/1 查得到，occurrence 用開始那年', async () => {
  const { holidaysAt } = await load();
  const got = holidaysAt(jst(2027, 1, 1, 12));
  const ny = got.find((h) => h.id === 'new-year');
  assert.ok(ny, '1/1 查不到跨年');
  assert.equal(ny.occurrence, 'new-year@2026');
  assert.equal(ny.startMs, jst(2026, 12, 31));
  assert.equal(ny.coreEndMs, jst(2027, 1, 2));
  assert.equal(ny.endMs, jst(2027, 1, 3));
  // 12/31 當天也是同一筆
  assert.equal(holidaysAt(jst(2026, 12, 31, 23, 59)).find((h) => h.id === 'new-year').occurrence, 'new-year@2026');
  // 1/2 是延長的那一天，還在；1/3 的 0 時才結束
  assert.ok(holidaysAt(jst(2027, 1, 2, 12)).some((h) => h.id === 'new-year'));
  assert.ok(!holidaysAt(jst(2027, 1, 3)).some((h) => h.id === 'new-year'));
});

test('holidaysBetween：開始或進行中的都算，照開始時刻排', async () => {
  const { holidaysBetween } = await load();
  // 從聖誕節中間看到跨年
  const got = holidaysBetween(jst(2026, 12, 25, 12), jst(2027, 1, 1, 12));
  assert.deepEqual(got.map((h) => h.occurrence), ['christmas@2026', 'new-year@2026']);
  // 整年：照開始時刻遞增
  const year = holidaysBetween(jst(2026, 1, 1), jst(2026, 12, 31, 23, 59));
  for (let i = 1; i < year.length; i++) assert.ok(year[i - 1].startMs <= year[i].startMs);
  // 2026 年：新年（前一年 12/31 開始、1/1 進行中）、除夕春節、清明、愚人節、端午、七夕、中秋、萬聖節、聖誕、跨年
  assert.deepEqual(year.map((h) => h.id), [
    'new-year', 'lunar-new-year', 'april-fools', 'qingming', 'dragon-boat', 'qixi',
    'mid-autumn', 'halloween', 'christmas', 'new-year',
  ]);
  assert.equal(year[0].occurrence, 'new-year@2025');
  // 結束時刻剛好等於 fromMs 的不算
  assert.deepEqual(holidaysBetween(jst(2026, 12, 27), jst(2026, 12, 27, 1)), []);
  // fromMs 比 toMs 晚要丟錯
  assert.throws(() => holidaysBetween(2, 1), RangeError);
});

test('超出農曆表範圍：農曆節日不觸發，警告每個節日每年一次，國曆和節氣照常', async () => {
  const { holidaysBetween, holidaysAt } = await load();
  const warnings = [];
  const warn = (msg) => warnings.push(msg);
  const opts = { warn };
  const lunarIds = ['lunar-new-year', 'dragon-boat', 'qixi', 'mid-autumn'];

  const got = holidaysBetween(jst(2041, 1, 1), jst(2041, 12, 31, 23, 59), opts);
  const ids = got.map((h) => h.id);
  for (const id of lunarIds) assert.ok(!ids.includes(id), `${id} 不該觸發`);
  for (const id of ['qingming', 'april-fools', 'halloween', 'christmas', 'new-year']) {
    assert.ok(ids.includes(id), `${id} 應該照常`);
  }
  assert.equal(warnings.length, 4, `警告：${warnings.join(' | ')}`);
  for (const id of lunarIds) assert.equal(warnings.filter((w) => w.includes(id)).length, 1, id);
  assert.ok(warnings.every((w) => w.includes('2041')));

  // 再查一次，同一年不再警告
  holidaysBetween(jst(2041, 1, 1), jst(2041, 12, 31, 23, 59), opts);
  holidaysAt(jst(2041, 9, 20), opts);
  assert.equal(warnings.length, 4);

  // 另一年再警告一次
  holidaysAt(jst(2045, 9, 20), opts);
  assert.equal(warnings.length, 8);

  // 表範圍內不警告；沒給 warn 也不能丟錯
  const w2 = [];
  holidaysBetween(jst(2030, 1, 1), jst(2030, 12, 31, 23, 59), { warn: (m) => w2.push(m) });
  assert.deepEqual(w2, []);
  assert.doesNotThrow(() => holidaysAt(jst(2050, 9, 20)));
  assert.ok(holidaysAt(jst(2050, 12, 24, 12)).some((h) => h.id === 'christmas'));
});

test('和時區無關：四種 TZ 各跑一次，輸出逐字相同', async () => {
  const script = `
    const { holidaysBetween, holidaysAt, towerDay } = await import(process.argv[1]);
    const H = 3600000;
    const out = {
      between: holidaysBetween(Date.UTC(2025, 5, 1), Date.UTC(2041, 5, 1)),
      samples: [],
    };
    for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2030, 0, 1); ms += 5 * H + 17 * 60000) {
      out.samples.push([ms, towerDay(ms), holidaysAt(ms).map((h) => h.occurrence)]);
    }
    process.stdout.write(JSON.stringify(out));
  `;
  const run = (tz) => execFileSync(process.execPath,
    ['--input-type=module', '-e', script, pathToFileURL(fileURLToPath(CAL_URL)).href],
    { env: { ...process.env, TZ: tz }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const zones = ['UTC', 'Asia/Hong_Kong', 'Asia/Tokyo', 'America/Los_Angeles'];
  const outs = zones.map(run);
  assert.ok(outs[0].length > 1000, '輸出太短，可能沒算到東西');
  for (let i = 1; i < zones.length; i++) assert.equal(outs[i], outs[0], `${zones[i]} 和 ${zones[0]} 不同`);
});

test('dayOf 可以換：照 UTC−8 算日子，聖誕節的起訖時刻移動 17 小時', async () => {
  const { holidaysBetween, towerDay } = await load();
  const utcMinus8 = (ms) => Math.floor((ms - 8 * H) / DAY) * DAY + 8 * H;
  assert.equal(towerDay(jst(2026, 12, 24, 5)), jst(2026, 12, 24));
  const find = (opts) => holidaysBetween(jst(2026, 12, 1), jst(2026, 12, 31), opts).find((h) => h.id === 'christmas');
  const base = find({});
  const moved = find({ dayOf: utcMinus8 });
  // 照 UTC−8 的 12/24 0 時，是 UTC 12/24 08:00
  assert.equal(moved.startMs, Date.UTC(2026, 11, 24, 8));
  assert.equal(moved.startMs - base.startMs, 17 * H);
  assert.equal(moved.endMs - base.endMs, 17 * H);
  assert.equal(moved.occurrence, 'christmas@2026');

  // 農曆（中秋）和節氣（清明）走另外的路徑，也要跟著換日方式移位
  const shifted = (id, year) => {
    const all = holidaysBetween(jst(year, 1, 1), jst(year, 12, 31, 23, 59));
    const a = all.find((h) => h.id === id);
    const b = holidaysBetween(jst(year, 1, 1), jst(year, 12, 31, 23, 59), { dayOf: utcMinus8 })
      .find((h) => h.id === id);
    return [a, b];
  };
  // 中秋 2026 是 9/25：UTC−8 的 9/25 0 時是 UTC 9/25 08:00，比塔的 0 時晚 17 小時
  const [midJst, midMoved] = shifted('mid-autumn', 2026);
  assert.equal(midMoved.startMs, Date.UTC(2026, 8, 25, 8));
  assert.equal(midMoved.startMs - midJst.startMs, 17 * H);
  assert.equal(midMoved.endMs - midJst.endMs, 17 * H);
  // 清明 2026 太陽黃經 15° 在 4/5 的塔的日子裡；換成 UTC−8 後那一刻所在的日子要重新判斷，
  // 起點一定是 UTC−8 的 0 時，而且連續 3 天
  const [qmJst, qmMoved] = shifted('qingming', 2026);
  assert.equal((qmMoved.startMs - 8 * H) % DAY, 0);
  assert.equal(qmMoved.endMs - qmMoved.startMs, 3 * DAY);
  assert.ok(Math.abs(qmMoved.startMs - qmJst.startMs) <= DAY);
});

test('同時兩個節日：照 priority 由大到小，同分的開始晚的在前', async () => {
  const { holidaysAt } = await load();
  const table = [
    { id: 'low', date: { solar: [5, 5] }, priority: 1 },
    { id: 'high', date: { solar: [5, 5] }, priority: 5 },
    { id: 'early', date: { solar: [5, 4] }, days: 2, priority: 1 },
    { id: 'late', date: { solar: [5, 5] }, priority: 1, hours: [6, 12] },
  ];
  const ids = holidaysAt(jst(2027, 5, 5, 8), { table }).map((h) => h.id);
  assert.deepEqual(ids, ['high', 'late', 'low', 'early']);
  // 全部有時，同分的 late（6 時開始）比 low、early 晚開始，所以在前面
});

test('checkHolidays：格式錯誤會丟出說明清楚的錯誤', async () => {
  const { checkHolidays, DEFAULT_HOLIDAYS } = await load();
  assert.doesNotThrow(() => checkHolidays(DEFAULT_HOLIDAYS));
  const ok = { id: 'x', date: { solar: [1, 2] } };
  assert.doesNotThrow(() => checkHolidays([ok]));

  const bad = (entry, pattern) => assert.throws(() => checkHolidays([entry]), pattern);
  assert.throws(() => checkHolidays({}), /陣列/);
  bad({ date: { solar: [1, 2] } }, /id/);
  bad({ id: '', date: { solar: [1, 2] } }, /id/);
  assert.throws(() => checkHolidays([ok, ok]), /重複/);
  bad({ id: 'x' }, /date/);
  bad({ id: 'x', date: {} }, /date/);
  bad({ id: 'x', date: { solar: [13, 1] } }, /solar/);
  bad({ id: 'x', date: { solar: [2, 30] } }, /solar/);
  bad({ id: 'x', date: { solar: [1] } }, /solar/);
  bad({ id: 'x', date: { lunar: [0, 1] } }, /lunar/);
  bad({ id: 'x', date: { lunar: [8, 31] } }, /lunar/);
  bad({ id: 'x', date: { term: 400 } }, /term/);
  bad({ id: 'x', date: { lunarEve: false } }, /lunarEve/);
  bad({ id: 'x', date: { solr: [1, 2] } }, /date/);
  bad({ id: 'x', date: { solar: [1, 2], lunar: [1, 1] } }, /date/);
  bad({ id: 'x', date: { solar: [1, 2] }, days: 0 }, /days/);
  bad({ id: 'x', date: { solar: [1, 2] }, days: 1.5 }, /days/);
  bad({ id: 'x', date: { solar: [1, 2] }, hours: [5, 5] }, /hours/);
  bad({ id: 'x', date: { solar: [1, 2] }, hours: [0] }, /hours/);
  bad({ id: 'x', date: { solar: [1, 2] }, priority: 'a' }, /priority/);
  bad({ id: 'x', date: { solar: [1, 2] }, tags: 'night' }, /tags/);
  bad({ id: 'x', date: { solar: [1, 2] }, afterDays: -1 }, /afterDays/);
  bad({ id: 'x', date: { solar: [1, 2] }, afterDays: 1.5 }, /afterDays/);
  bad({ id: 'x', date: { solar: [1, 2] }, afterDays: '1' }, /afterDays/);
  bad({ id: 'x', date: { solar: [1, 2] }, sky: 5 }, /sky/);
  bad({ id: 'x', date: { solar: [1, 2] }, weather: { kind: 'hail' } }, /weather/);
  bad({ id: 'x', date: { solar: [1, 2] }, weather: { kind: 'rain', intensity: 2 } }, /intensity/);
  bad({ id: 'x', date: { solar: [1, 2] }, climate: { wetShare: 2, wetMinutes: [6, 25], stormShare: 0 } }, /wetShare/);
  bad({ id: 'x', date: { solar: [1, 2] }, climate: { wetShare: 0.1, wetMinutes: [25, 6], stormShare: 0 } }, /wetMinutes/);
  bad({ id: 'x', date: { solar: [1, 2] }, shuffle: { everyS: 0, fadeS: 1 } }, /everyS/);

  // weather / climate / shuffle 只能有一個
  const w = { kind: 'clear' };
  const c = { wetShare: 0.1, wetMinutes: [6, 25], stormShare: 0.1 };
  const s = { everyS: 120, fadeS: 10 };
  bad({ id: 'x', date: { solar: [1, 2] }, weather: w, climate: c }, /三選一|只能/);
  bad({ id: 'x', date: { solar: [1, 2] }, weather: w, shuffle: s }, /三選一|只能/);
  bad({ id: 'x', date: { solar: [1, 2] }, climate: c, shuffle: s }, /三選一|只能/);
  bad({ id: 'x', date: { solar: [1, 2] }, weather: w, climate: c, shuffle: s }, /三選一|只能/);
  for (const extra of [{ weather: w }, { climate: c }, { shuffle: s }]) {
    assert.doesNotThrow(() => checkHolidays([{ id: 'x', date: { solar: [1, 2] }, ...extra }]));
  }
  // 錯誤訊息要指出是哪一個節日
  assert.throws(() => checkHolidays([ok, { id: 'oops', date: {} }]), /oops/);
  // 自訂表有錯時，查詢也會丟錯
  const { holidaysAt } = await load();
  assert.throws(() => holidaysAt(0, { table: [{ date: { solar: [1, 2] } }] }), /id/);
});

test('預設節日表：九個節日，起訖的規則、天氣的寫法和設計文件一致', async () => {
  const { DEFAULT_HOLIDAYS } = await load();
  assert.ok(Object.isFrozen(DEFAULT_HOLIDAYS));
  assert.ok(Object.isFrozen(DEFAULT_HOLIDAYS[0]));
  assert.ok(Object.isFrozen(DEFAULT_HOLIDAYS[0].tags));
  const by = Object.fromEntries(DEFAULT_HOLIDAYS.map((h) => [h.id, h]));
  assert.deepEqual(Object.keys(by).sort(), [
    'april-fools', 'christmas', 'dragon-boat', 'halloween', 'lunar-new-year',
    'mid-autumn', 'new-year', 'qingming', 'qixi',
  ]);
  assert.equal(DEFAULT_HOLIDAYS.length, 9);

  // 日期
  assert.deepEqual({ ...by['new-year'].date }, { solar: [12, 31] });
  assert.equal(by['new-year'].days, 2);
  assert.deepEqual({ ...by['lunar-new-year'].date }, { lunarEve: true });
  assert.equal(by['lunar-new-year'].days, 2);
  assert.deepEqual({ ...by.qingming.date }, { term: 15 });
  assert.equal(by.qingming.days, 2, '節日本身 2 天，加延長的 1 天，合計 3 天');
  assert.deepEqual({ ...by['april-fools'].date }, { solar: [4, 1] });
  assert.deepEqual({ ...by['dragon-boat'].date }, { lunar: [5, 5] });
  assert.deepEqual({ ...by.qixi.date }, { lunar: [7, 7] });
  assert.deepEqual({ ...by['mid-autumn'].date }, { lunar: [8, 15] });
  assert.deepEqual({ ...by.halloween.date }, { solar: [10, 31] });
  assert.deepEqual({ ...by.christmas.date }, { solar: [12, 24] });
  assert.equal(by.christmas.days, 2);
  // 統一的長度規則：每個預設節日都在最後一天後面多延 1 天，不再另外寫 hours
  for (const [id, h] of Object.entries(by)) {
    assert.equal(h.afterDays, 1, id);
    assert.equal(h.hours, undefined, `${id} 不該再寫 hours`);
  }
  // 天氣的寫法
  assert.deepEqual({ ...by['new-year'].weather }, { kind: 'clear' });
  assert.deepEqual({ ...by['lunar-new-year'].weather }, { kind: 'clear' });
  assert.deepEqual({ ...by.qingming.weather }, { kind: 'rain', intensity: 0.3, visibilityM: 300 });
  assert.deepEqual({ ...by['april-fools'].shuffle }, { everyS: 120, fadeS: 10 });
  assert.equal(by['april-fools'].weather, undefined);
  assert.deepEqual({ ...by['dragon-boat'].climate, wetMinutes: [...by['dragon-boat'].climate.wetMinutes] },
    { wetShare: 0.6, wetMinutes: [30, 120], stormShare: 0.3 });
  assert.deepEqual({ ...by.qixi.weather }, { kind: 'clear' });
  assert.deepEqual({ ...by['mid-autumn'].weather }, { kind: 'clear' });
  assert.equal(by.halloween.climate.wetShare, 0.4);
  assert.equal(by.halloween.climate.stormShare, 0.6);
  assert.deepEqual({ ...by.christmas.weather }, { kind: 'snow', intensity: 0.6 });

  // 天空的畫面：中秋月色偏暖，萬聖節是血月（暗紅），其他先留空
  assert.deepEqual({ ...by['mid-autumn'].sky }, { moonTint: 0xffe2b0 });
  assert.equal(typeof by.halloween.sky.moonTint, 'number');
  for (const id of Object.keys(by)) if (id !== 'mid-autumn' && id !== 'halloween') assert.ok(!by[id].sky, `${id} 的 sky 要先留空`);

  // 沒有任何節日是奇幻的：這個欄位已經拿掉
  for (const [id, h] of Object.entries(by)) assert.equal('fantasy' in h, false, id);
  // 名稱
  for (const h of DEFAULT_HOLIDAYS) {
    assert.equal(typeof h.name.zh, 'string');
    assert.equal(typeof h.name.en, 'string');
  }
});
