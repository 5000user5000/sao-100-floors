// 節日的長度（統一規則）、各時區的覆蓋範圍、萬聖節的血月和放晴時段、奇幻標記拿掉。
// 只用 Node 內建測試。執行：node --test docs/shared/almanac/tests/holiday-span.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const loadCalendar = () => import('../calendar.js');
const loadCompose = () => import('../compose.js');

const H = 3600000;
const MIN = 60000;
const DAY = 24 * H;
const TOWER_OFFSET = 9 * H; // 塔內時間 UTC+9
const jst = (y, m, d, h = 0, min = 0) => Date.UTC(y, m - 1, d, h, min) - TOWER_OFFSET;
// 塔內的日期（年、月、日），測試用
const towerDate = (ms) => { const d = new Date(ms + TOWER_OFFSET); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };

const YEARS = Array.from({ length: 15 }, (_, i) => 2026 + i);

// 每一年所有預設節日的實際起訖
async function occurrencesOf(year) {
  const { holidaysBetween } = await loadCalendar();
  return holidaysBetween(jst(year, 1, 1), jst(year, 12, 31, 23, 59));
}

// ── 統一的長度規則 ──

test('2026 和 2027 年：九個節日的實際起訖（塔內時間）', async () => {
  // [id, 開始, 結束]；結束是「最後一天的隔天 24 時」，寫成下一天的 0 時
  const expected = {
    2026: [
      ['lunar-new-year', [2026, 2, 16], [2026, 2, 19]],
      ['april-fools', [2026, 4, 1], [2026, 4, 3]],
      ['qingming', [2026, 4, 5], [2026, 4, 8]],
      ['dragon-boat', [2026, 6, 19], [2026, 6, 21]],
      ['qixi', [2026, 8, 19], [2026, 8, 21]],
      ['mid-autumn', [2026, 9, 25], [2026, 9, 27]],
      ['halloween', [2026, 10, 31], [2026, 11, 2]],
      ['christmas', [2026, 12, 24], [2026, 12, 27]],
      ['new-year', [2026, 12, 31], [2027, 1, 3]],
    ],
    2027: [
      ['lunar-new-year', [2027, 2, 5], [2027, 2, 8]],
      ['april-fools', [2027, 4, 1], [2027, 4, 3]],
      ['qingming', [2027, 4, 5], [2027, 4, 8]],
      ['dragon-boat', [2027, 6, 9], [2027, 6, 11]],
      ['qixi', [2027, 8, 8], [2027, 8, 10]],
      ['mid-autumn', [2027, 9, 15], [2027, 9, 17]],
      ['halloween', [2027, 10, 31], [2027, 11, 2]],
      ['christmas', [2027, 12, 24], [2027, 12, 27]],
      ['new-year', [2027, 12, 31], [2028, 1, 3]],
    ],
  };
  for (const [year, rows] of Object.entries(expected)) {
    const got = await occurrencesOf(Number(year));
    for (const [id, from, to] of rows) {
      const h = got.find((x) => x.id === id && x.occurrence === `${id}@${year}`);
      assert.ok(h, `${year} 年找不到 ${id}`);
      assert.equal(h.startMs, jst(...from), `${year} ${id} 開始`);
      assert.equal(h.endMs, jst(...to), `${year} ${id} 結束`);
    }
  }
});

test('每個預設節日、每一年：結束 ＝ 節日本身結束 ＋ 1 天；節日本身是 days 天', async () => {
  const { DEFAULT_HOLIDAYS } = await loadCalendar();
  const days = Object.fromEntries(DEFAULT_HOLIDAYS.map((h) => [h.id, h.days ?? 1]));
  for (const year of YEARS) {
    for (const h of await occurrencesOf(year)) {
      assert.equal(h.coreEndMs - h.startMs, days[h.id] * DAY, `${h.occurrence} 節日本身的長度`);
      assert.equal(h.endMs - h.coreEndMs, DAY, `${h.occurrence} 只往後多延 1 天`);
      assert.equal(h.startMs % DAY, jst(2000, 1, 1) % DAY, `${h.occurrence} 從塔內 0 時開始`);
    }
  }
});

test('樓層自己的節日：不自動套這條規則，照寫的起訖；afterDays 可以自己指定', async () => {
  const { holidaysBetween } = await loadCalendar();
  const table = [
    { id: 'plain', date: { solar: [5, 5] }, days: 2 },
    { id: 'long', date: { solar: [6, 6] }, days: 1, afterDays: 2 },
    { id: 'timed', date: { solar: [7, 7] }, days: 1, afterDays: 1, hours: [6, 12] },
  ];
  const got = Object.fromEntries(holidaysBetween(jst(2027, 1, 1), jst(2027, 12, 31), { table }).map((h) => [h.id, h]));
  assert.equal(got.plain.startMs, jst(2027, 5, 5));
  assert.equal(got.plain.endMs, jst(2027, 5, 7), '沒寫 afterDays 就是 0，和以前一樣');
  assert.equal(got.plain.coreEndMs, got.plain.endMs);
  assert.equal(got.long.endMs, jst(2027, 6, 9), '節日本身 1 天，延 2 天');
  assert.equal(got.long.coreEndMs, jst(2027, 6, 7));
  // 自己寫了 hours：照 hours；節日本身的結束不會超過整個節日的結束
  assert.equal(got.timed.startMs, jst(2027, 7, 7, 6));
  assert.equal(got.timed.endMs, jst(2027, 7, 7, 12));
  assert.ok(got.timed.coreEndMs <= got.timed.endMs);
});

// ── 各時區的當地當天都在範圍內 ──

// 整點時區 UTC-12 到 UTC+9，再加幾個不是整點的
const WHOLE_ZONES = Array.from({ length: 22 }, (_, i) => -12 + i);
const ODD_ZONES = [-9.5, -3.5, 5.5, 5.75];
const ZONES = [...WHOLE_ZONES, ...ODD_ZONES];
const zoneName = (z) => `UTC${z >= 0 ? '+' : '-'}${Math.floor(Math.abs(z))}${Number.isInteger(z) ? '' : `:${String(Math.round((Math.abs(z) % 1) * 60)).padStart(2, '0')}`}`;

// 某個節日「節日本身」在某個時區的當地起訖：日期和塔內的節日日期相同，當地 0 時到最後一天的 24 時
function localCore(h, days, zoneHours) {
  const [y, m, d] = towerDate(h.startMs);
  const offset = zoneHours * H;
  return { start: Date.UTC(y, m - 1, d) - offset, end: Date.UTC(y, m - 1, d + days) - offset };
}

test('UTC-12 到 UTC+9（含不是整點的時區）：九個節日、2026～2040 每一年，當地節日本身的整段都在範圍內', async () => {
  const { DEFAULT_HOLIDAYS } = await loadCalendar();
  const days = Object.fromEntries(DEFAULT_HOLIDAYS.map((h) => [h.id, h.days ?? 1]));
  let checked = 0;
  for (const year of YEARS) {
    for (const h of await occurrencesOf(year)) {
      for (const zone of ZONES) {
        const local = localCore(h, days[h.id], zone);
        assert.ok(local.start >= h.startMs, `${h.occurrence} 在 ${zoneName(zone)} 的當地 0 時比節日開始早 ${(h.startMs - local.start) / H} 小時`);
        assert.ok(local.end <= h.endMs, `${h.occurrence} 在 ${zoneName(zone)} 的當地最後一天 24 時比節日結束晚 ${(local.end - h.endMs) / H} 小時`);
        checked++;
      }
    }
  }
  assert.ok(checked > 3000, `只檢查了 ${checked} 筆`);
});

// UTC+10 到 UTC+14：當地節日當天最前面幾個小時不在範圍內。這是已知而且接受的取捨（寫成測試，才不會被當成錯誤）
const SHORTFALL_H = { 10: 1, 11: 2, 12: 3, 13: 4, 14: 5 };

test('UTC+10 到 UTC+14：當地節日當天最前面幾個小時不在範圍內，少的小時數固定（已知而且接受）', async () => {
  const { DEFAULT_HOLIDAYS } = await loadCalendar();
  const days = Object.fromEntries(DEFAULT_HOLIDAYS.map((h) => [h.id, h.days ?? 1]));
  for (const year of YEARS) {
    for (const h of await occurrencesOf(year)) {
      for (const [zone, hours] of Object.entries(SHORTFALL_H)) {
        const local = localCore(h, days[h.id], Number(zone));
        assert.equal(h.startMs - local.start, hours * H, `${h.occurrence} 在 UTC+${zone} 少 ${hours} 小時`);
        assert.ok(local.end <= h.endMs, `${h.occurrence} 在 UTC+${zone} 的結尾仍然在範圍內`);
      }
    }
  }
});

test('說明文件把 UTC+10 到 UTC+14 少的小時數寫出來，也寫了統一的長度規則', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const [zone, hours] of Object.entries(SHORTFALL_H)) {
    assert.match(readme, new RegExp(`UTC\\+${zone}[^\\n]*${hours} 小時`), `README 沒有寫 UTC+${zone} 少 ${hours} 小時`);
  }
  assert.ok(readme.includes('隔天 24 時') || readme.includes('隔天的 24 時'), 'README 沒有寫「最後一天的隔天 24 時」');
  assert.ok(readme.includes('UTC+9'), 'README 沒有用「塔內時間（UTC+9）」的說法');
  assert.ok(!readme.includes('日本時間'), 'README 還有「日本時間」');
  // 開頭講代號的那一句有「不是原作名稱」，只放過這一處
  assert.ok(!readme.replace('不是原作名稱', '').includes('原作'), 'README 不要寫原作設定');
});

// ── 萬聖節：血月配雷雨，留放晴的時段 ──

test('萬聖節的月亮是暗紅色（血月），格式和中秋一樣（sky.moonTint）', async () => {
  const { DEFAULT_HOLIDAYS } = await loadCalendar();
  const hw = DEFAULT_HOLIDAYS.find((h) => h.id === 'halloween');
  const tint = hw.sky.moonTint;
  assert.equal(typeof tint, 'number');
  const [r, g, b] = [(tint >> 16) & 255, (tint >> 8) & 255, tint & 255];
  assert.ok(r >= 0x60 && r > g * 2 && r > b * 2, `要是暗紅色，這個是 #${tint.toString(16)}`);
  assert.deepEqual(Object.keys(hw.sky), ['moonTint']);
  assert.ok(hw.climate, '天氣維持偏雷雨的氣候');
});

test('萬聖節期間每一年：放晴至少佔四成，而且兩天裡各有一段連續 30 分鐘以上的放晴（多個種子、多個樓層）', async () => {
  const { forecast } = await loadCompose();
  let windows = 0;
  let lowestShare = 1;
  let shortestRun = Infinity;
  for (const towerSeed of [1, 7, 20221106]) {
    for (const floor of [1, 22, 80]) {
      for (const year of YEARS) {
        const from = jst(year, 10, 31);
        const to = from + 2 * DAY;
        const segs = forecast(from, to, floor, { towerSeed });
        // 相鄰的晴合併成一段
        const clears = [];
        for (const s of segs) {
          if (s.kind !== 'clear') continue;
          const last = clears.at(-1);
          if (last && last.endMs === s.startMs) last.endMs = s.endMs; else clears.push({ startMs: s.startMs, endMs: s.endMs });
        }
        const total = clears.reduce((n, c) => n + c.endMs - c.startMs, 0);
        const label = `種子 ${towerSeed}、第 ${floor} 層、${year}`;
        assert.ok(total / (2 * DAY) >= 0.4, `${label}：放晴只佔 ${(total / (2 * DAY) * 100).toFixed(1)}%`);
        for (const day of [0, 1]) {
          const lo = from + day * DAY;
          const hi = lo + DAY;
          const longest = Math.max(0, ...clears.map((c) => Math.min(c.endMs, hi) - Math.max(c.startMs, lo))) / MIN;
          assert.ok(longest >= 30, `${label} 第 ${day + 1} 天最長的連續放晴只有 ${longest.toFixed(0)} 分鐘`);
          shortestRun = Math.min(shortestRun, longest);
        }
        lowestShare = Math.min(lowestShare, total / (2 * DAY));
        windows++;
      }
    }
  }
  assert.equal(windows, 135);
  assert.ok(lowestShare >= 0.4 && shortestRun >= 30);
});

// ── 奇幻標記拿掉 ──

test('沒有任何預設節日帶 fantasy；節日查詢和快照的每一筆也都沒有這個欄位', async () => {
  const { DEFAULT_HOLIDAYS, holidaysAt } = await loadCalendar();
  const { composeSnapshot } = await loadCompose();
  for (const h of DEFAULT_HOLIDAYS) assert.equal(Object.hasOwn(h, 'fantasy'), false, h.id);
  for (const ms of [jst(2026, 4, 1, 12), jst(2026, 10, 31, 20), jst(2026, 12, 24, 12)]) {
    for (const h of holidaysAt(ms)) assert.equal(Object.hasOwn(h, 'fantasy'), false, h.id);
    for (const h of composeSnapshot(ms, 80).holidays) assert.equal(Object.hasOwn(h, 'fantasy'), false, h.id);
  }
});

test('快照裡每個節日帶 coreEndMs（節日本身的結束），和 endMs 分開', async () => {
  const { composeSnapshot } = await loadCompose();
  const snap = composeSnapshot(jst(2026, 12, 25, 12), 80);
  const xmas = snap.holidays.find((h) => h.id === 'christmas');
  assert.equal(xmas.coreEndMs, jst(2026, 12, 26));
  assert.equal(xmas.endMs, jst(2026, 12, 27));
});

test('樓層自己的節日寫了 fantasy：不擋，忽略它，同一份表只提醒一次（說這個欄位已經拿掉）', async () => {
  const { holidaysAt, holidaysBetween, checkHolidays } = await loadCalendar();
  const table = [
    { id: 'mine', date: { solar: [5, 5] }, fantasy: true },
    { id: 'also', date: { solar: [6, 6] }, fantasy: false },
    { id: 'clean', date: { solar: [7, 7] } },
  ];
  assert.doesNotThrow(() => checkHolidays(table));
  assert.doesNotThrow(() => checkHolidays([{ id: 'x', date: { solar: [1, 2] }, fantasy: 'not a boolean' }]));
  const warnings = [];
  const warn = (message) => warnings.push(message);
  const [got] = holidaysAt(jst(2027, 5, 5, 12), { table, warn });
  assert.equal(got.id, 'mine');
  assert.equal(Object.hasOwn(got, 'fantasy'), false, '回傳的資料裡沒有 fantasy');
  assert.equal(warnings.length, 1, warnings.join(' | '));
  assert.ok(warnings[0].includes('fantasy') && warnings[0].includes('mine') && warnings[0].includes('also'));
  assert.ok(!warnings[0].includes('clean'));
  // 同一個 warn 再查幾次：不重複提醒
  holidaysAt(jst(2027, 6, 6, 12), { table, warn });
  holidaysBetween(jst(2027, 1, 1), jst(2027, 12, 31), { table, warn });
  assert.equal(warnings.length, 1);
  // 沒給 warn 也不能出錯
  assert.doesNotThrow(() => holidaysAt(jst(2027, 5, 5, 12), { table }));
});

test('預設的節日表不寫 fantasy，所以不會有這個提醒', async () => {
  const { holidaysBetween } = await loadCalendar();
  const warnings = [];
  holidaysBetween(jst(2026, 1, 1), jst(2026, 12, 31), { warn: (m) => warnings.push(m) });
  assert.deepEqual(warnings, []);
});

test('說明文件不再講「奇幻」的畫面要不要出現，也不再寫「彩色的雨」待定', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(!readme.includes('奇幻'), 'README 還有「奇幻」');
  assert.ok(!readme.includes('彩色'), 'README 還有「彩色」');
  const calendar = readFileSync(new URL('../calendar.js', import.meta.url), 'utf8');
  assert.ok(!calendar.includes('彩色'), 'calendar.js 還有「彩色」');
  assert.ok(!calendar.includes('紫黑'), 'calendar.js 還有「紫黑」');
  assert.ok(!calendar.includes('日本時間'), 'calendar.js 還有「日本時間」');
});

// ── 自己寫了 hours：核心結束就是整段結束 ──

test('自己寫了 hours：核心結束等於整段結束，起點不晚於核心結束（同日、跨夜、整段都在第二天）', async () => {
  const { holidaysBetween, holidaysAt } = await loadCalendar();
  // [hours, 說明]；時刻都從 12 月 23 日塔內 0 時算起
  const cases = [[[6, 12], '同日'], [[12, 36], '跨夜'], [[22, 26], '晚上到隔天凌晨'], [[26, 30], '整段都在第二天'], [[0, 24], '整天'], [[0, 48], '兩天']];
  for (const [hours, label] of cases) {
    const table = [{ id: 'night', date: { solar: [12, 23] }, hours }];
    const [h] = holidaysBetween(jst(2027, 12, 22), jst(2027, 12, 26), { table });
    const d0 = jst(2027, 12, 23);
    assert.equal(h.startMs, d0 + hours[0] * H, `${label} 起點`);
    assert.equal(h.endMs, d0 + hours[1] * H, `${label} 整段結束`);
    assert.equal(h.coreEndMs, h.endMs, `${label} 核心結束就是整段結束`);
    assert.ok(h.startMs <= h.coreEndMs && h.coreEndMs <= h.endMs, `${label} 起點 ≤ 核心結束 ≤ 整段結束`);
    // 結束前 1 毫秒，活動還在，而且還在核心時段內
    const [last] = holidaysAt(h.endMs - 1, { table });
    assert.ok(last && last.coreEndMs > h.endMs - 1, `${label} 結束前 1 毫秒還在核心時段內`);
  }
});

test('自己寫了 hours，同時寫了 days、afterDays：照 hours，核心結束還是等於整段結束', async () => {
  const { holidaysBetween } = await loadCalendar();
  const table = [{ id: 'both', date: { solar: [7, 7] }, days: 3, afterDays: 2, hours: [22, 26] }];
  const [h] = holidaysBetween(jst(2027, 7, 6), jst(2027, 7, 12), { table });
  assert.equal(h.endMs, jst(2027, 7, 7) + 26 * H);
  assert.equal(h.coreEndMs, h.endMs);
});

test('沒寫 hours 的節日（自己加的）：核心結束和整段結束照 days、afterDays，和以前一樣', async () => {
  const { holidaysBetween } = await loadCalendar();
  const table = [{ id: 'plain', date: { solar: [5, 5] }, days: 2, afterDays: 1 }];
  const [h] = holidaysBetween(jst(2027, 5, 1), jst(2027, 5, 12), { table });
  assert.equal(h.coreEndMs, jst(2027, 5, 7));
  assert.equal(h.endMs, jst(2027, 5, 8));
});

test('九個預設節日：2026 到 2040 年的起點、核心結束、整段結束，和改之前逐筆相同', async () => {
  const { holidaysBetween } = await loadCalendar();
  const { createHash } = await import('node:crypto');
  const rows = [];
  for (const year of YEARS) {
    for (const h of holidaysBetween(jst(year, 1, 1) - 5 * DAY, jst(year + 1, 1, 1) + 5 * DAY)) rows.push([h.occurrence, h.startMs, h.coreEndMs, h.endMs]);
  }
  const uniq = [...new Map(rows.map((r) => [r[0], r])).values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  assert.equal(uniq.length, 136);
  assert.equal(createHash('sha256').update(JSON.stringify(uniq)).digest('hex').slice(0, 16), 'd3d94d8cd42f6fe8');
});

test('說明文件：寫了 hours 的節日，核心結束就是整段結束；UTC+9 以東的時區（含不是整點的）也列出來', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const line = readme.split('\n').find((l) => l.includes('hours') && l.includes('coreEndMs')) ?? '';
  assert.ok(line.includes('coreEndMs') && line.includes('endMs'), '寫了 hours 時 coreEndMs 的行為要寫出來');
  assert.ok(/等於|就是/.test(line), line);
  assert.ok(readme.includes('UTC+9:30'), '比塔內時間更早過午夜的地方，要提到不是整點的 UTC+9:30');
});

test('曆書的 README：同一時刻同一層同樣的設定結果相同；愚人節怎麼跳；mode 和 season；指到 CYCLE.md', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(!readme.includes('所有玩家同一時刻看到同樣的節日和天氣'));
  assert.ok(readme.includes('同一層'), '同一時刻、同一層');
  const fools = readme.split('\n').find((l) => l.startsWith('- 節日指定天氣的')) ?? '';
  assert.ok(fools.includes('清單') && fools.includes('等機率') && fools.includes('晴、雨、雷雨'), fools);
  assert.ok(readme.includes('CYCLE.md'));
  assert.ok(readme.split('\n').some((l) => l.includes('season') && l.includes('預設')));
  assert.ok(readme.split('\n').some((l) => l.includes('mode') && l.includes('cycle')));
});

test('曆書的 README：weather: false 不是只關節日的天氣，會讓這一層變成固定的晴（連清單也不用）；愚人節只能用 holidays 關', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const line = readme.split('\n').find((l) => l.includes('weather: false')) ?? '';
  assert.ok(line.includes('固定的晴') && line.includes('清單'), line);
  const fools = readme.split('\n').find((l) => l.startsWith('- 節日指定天氣的')) ?? '';
  assert.ok(fools.includes('holidays'), fools);
  assert.ok(!fools.includes('節日的天氣就不跳'), fools);
});

// ── 說明文件的節日表：代號和指定的天氣要跟程式一樣 ──
test('README 的節日表：每個預設節日都有代號和指定的天氣，和程式的節日表一致；一年有幾天會蓋過清單也對得上', async () => {
  const { DEFAULT_HOLIDAYS } = await loadCalendar();
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const rows = readme.split(/\r?\n/).filter((l) => l.startsWith('| ') && l.includes('`'));
  const WORDS = { clear: '晴', overcast: '陰', rain: '雨', storm: '雷雨', snow: '雪', fog: '霧' };
  let forcedDays = 0;
  for (const h of DEFAULT_HOLIDAYS) {
    const row = rows.find((l) => l.split('|')[2]?.trim() === `\`${h.id}\``);
    assert.ok(row, `節日表沒有 ${h.id} 這一列`);
    const cell = row.split('|')[5].trim();
    if (h.weather) {
      assert.ok(cell.startsWith(WORDS[h.weather.kind]), `${h.id} 指定的是 ${h.weather.kind}，表上寫「${cell}」`);
      if (h.weather.intensity !== undefined) assert.ok(cell.includes(`強度 ${h.weather.intensity}`), `${h.id} 的強度`);
      if (h.weather.visibilityM !== undefined) assert.ok(cell.includes(`能見度 ${h.weather.visibilityM} 公尺`), `${h.id} 的能見度`);
      forcedDays += (h.days ?? 1) + (h.afterDays ?? 0);
    } else {
      assert.ok(cell.startsWith(h.shuffle ? '整段期間每兩分鐘重抽' : '不指定'), `${h.id} 沒有指定天氣，表上寫「${cell}」`);
    }
  }
  assert.equal(rows.filter((l) => /^\| [^|]+ \| `[a-z-]+` \|/.test(l)).length, DEFAULT_HOLIDAYS.length, '表上的列數和預設節日一樣多');
  assert.ok(readme.includes(`一年合計 ${forcedDays} 天`), `有指定天氣的節日一年合計 ${forcedDays} 天`);
  assert.ok(readme.includes("off: ['qingming']"), '有寫怎麼用代號關掉個別節日');
});

test('數字規則：說明文件不說「不經過浮點數」「兩邊都收得下」，寫明產生器比較嚴，建議作者寫兩位小數', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(!readme.includes('不經過浮點數'), 'README 還有「不經過浮點數」');
  assert.ok(!readme.includes('兩邊都收得下'), 'README 還有「兩邊都收得下」');
  assert.ok(readme.includes('比較嚴'), 'README 沒有寫產生器比較嚴');
  assert.ok(readme.includes('`0.30`') && readme.includes('`0.70`'), 'README 沒有建議寫 0.30、0.70');
  assert.ok(readme.includes('0.30000000000000004'), 'README 沒有寫浮點數的例子');
  assert.ok(readme.includes('3e-1'), 'README 沒有提裸寫 3e-1 的例子');
});

test('空清單：說明文件不把「清單是空的」當成沒有清單；明寫空清單、空值或型別不對是不合格，重複的鍵也不合格', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(!readme.includes('清單是空的'), 'README 還有「清單是空的」');
  assert.ok(readme.includes('weather_cycle: []'), 'README 沒有寫明寫空清單的情況');
  assert.ok(readme.includes('只有沒寫這個鍵'), 'README 沒有寫只有沒寫這個鍵才算沒有清單');
  assert.ok(readme.includes('重複的鍵'), 'README 沒有寫重複的鍵也不合格');
});

test('適用條件：說明文件寫清單項目和合成後快照的差別；清單只到 kind 為止，節日的 kind 和 shown 照實寫', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(!readme.includes('同一時刻、同一層，每台電腦算出來的結果都一樣'), 'README 還說同一時刻大家算出來一樣（沒限定條件）');
  assert.ok(readme.includes('相同的時刻、樓層、種子、清單、設定和覆寫'), 'README 沒有限定「大家算出來一樣」的條件');
  assert.ok(readme.includes('節日指定一種天氣時') && readme.includes('愚人節從清單抽到的'), 'README 沒有分開寫節日指定天氣和愚人節從清單抽的來源');
  assert.ok(!readme.includes('來源是節日時'), 'README 還有「來源是節日時」這句（愚人節從清單抽也是節日來源，說法錯）');
  assert.ok(!readme.includes('寫了會被忽略並提醒一次。'), 'README 還說 fantasy 一定會提醒');
  assert.ok(readme.includes('只有直接查日曆') && readme.includes('經過主程式的服務查詢不會有警告'), 'README 沒有寫 fantasy 提醒的條件');
});

test('適用條件：README 只寫規則，不把資料檔現在的層數和項數寫死（層主加 kind 或新寫清單之後不用回來改）', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('清單項目沒填 `kind` 時，抽出來的 `kind` 和 `intensity` 是空值'));
  assert.ok(!/現有 \d+ 層的 \d+ 個項目/.test(readme), 'README 不寫會過期的數字');
});

test('說明文件：端午和萬聖節只調整季節排程，照清單抽的樓層不受影響；六個預設節日合計 16 天會指定天氣（README）', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('端午和萬聖節只調整季節排程，照清單抽的樓層不受影響'), 'README 沒有寫端午和萬聖節的範圍');
  assert.ok(readme.includes('指的是照清單抽的樓層（預設）') && readme.includes("有清單但寫了 `mode: 'tower'` 的樓層，和沒有清單的樓層一樣"), 'README 沒有說明「有清單的樓層」指的是照清單抽的樓層');
  assert.ok(readme.includes('六個預設節日合計 16 天會指定天氣，可能給出清單外的種類'), 'README 沒有寫 16 天的說明');
});

test('說明文件：明寫 mode 為 tower 時，有清單也照季節排程（README）', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes("明寫 `'tower'`，有清單也照季節排程"), 'README 沒有寫明寫 tower 的情況');
});

test('說明文件：解除覆寫後依當時仍生效的規則重算；不寫「節日期間就是節日的天氣」（README）', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('解除覆寫後依當時仍生效的規則重算'), 'README 沒有寫解除覆寫後的規則');
  assert.ok(!readme.includes('交還之後回到當時該有的天氣（節日期間就是節日的天氣）'), 'README 還有萬聖節解除覆寫會回到節日的說法');
});

test('說明文件：「固定的晴」限定在沒有更高優先的覆寫或固定天氣時（README）', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('沒有更高優先的覆寫或固定天氣時'), 'README 的 weather: false 說法沒有限定條件');
});

test('說明文件（第三部分）：2026～2040 年預設表內；愚人節每兩分鐘重抽，可連續相同；萬聖節不寫比例；資料檔過期的規則；不合格的寫法', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('2026～2040 年預設表內一年合計 16 天'), 'README 沒有寫 2026～2040 年預設表內的 16 天');
  assert.ok(readme.includes('2026～2040 年預設表內，六個預設節日合計 16 天會指定天氣'), 'README 的節日合計沒有加年份範圍');
  assert.equal(readme.split('每兩分鐘重抽，可連續相同').length - 1, 2, 'README 愚人節的表格和說明各要有一次「每兩分鐘重抽，可連續相同」');
  assert.ok(!readme.includes('每 2 分鐘換一次'), 'README 還有「每 2 分鐘換一次」');
  assert.ok(readme.includes('照季節排程的樓層，萬聖節期間氣候偏雷雨，仍留有放晴的時段。'), 'README 萬聖節沒有限定照季節排程的樓層（對照清單抽的樓層不成立）');
  assert.ok(!readme.includes('至少佔四成') && !readme.includes('每一年，放晴的時間'), 'README 還有萬聖節的比例數字');
  assert.ok(readme.includes('預設 Node 的測試（`tests/floor-weather.test.mjs`）列出差異樓層，Python 的測試略過實檔比對並提示啟用方式') && readme.includes('設 `ALMANAC_STRICT_FLOOR_WEATHER=1` 後兩邊都會因不一致而失敗，直接跑 `--check` 也會。'), 'README 資料檔過期的說法沒有照寫');
  assert.ok(readme.includes('預設寫入模式'), 'README 沒有寫預設寫入模式');
  assert.ok(readme.includes('根節點明寫空值不合格') && readme.includes('解析之後不是文字的鍵不合格') && readme.includes('`probability` 只收沒加引號的一般十進位寫法（例如 `0.35`，最多 32 個字元）') && readme.includes('出現明寫的標籤（例如 `!!str`）、錨點（`&a`）、別名（`*a`）、合併鍵（`<<`）或複合的鍵，這一層就不合格') && readme.includes('只有空白（照 JavaScript 的 `trim()` 判斷）或含代理碼位的跳脫寫法') && readme.includes('先改掉再跑一次，才會檢查這一層的其他設定') && readme.includes('其他欄位的值，產生器不檢查'), 'README 沒有寫三種新的不合格寫法');
  assert.ok(readme.includes('照清單抽的整數算法') && readme.includes('不保證最後一位相同'), 'README 的跨引擎保證沒有限定範圍');
});

test('說明文件：強度的預設只給有 kind 的項目；沒指定 kind 時強度是空值（README）', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('有 `kind` 的，強度用該種類的預設（晴 0，其他 0.6）'), 'README 的強度預設沒有限定 kind');
  assert.ok(readme.includes('沒指定 `kind` 時強度是空值'), 'README 沒有寫沒指定 kind 時強度是空值');
});
