// 天氣分類（kind）的允許值：六個，一字不差。
// 說明在 templates/WEATHER_KIND.md；這裡驗曆書各處的清單和它一樣，而且各處都只認這六個小寫字串。
// 執行：node --test docs/shared/almanac/tests/weather-kinds.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const read = (...parts) => readFileSync(path.join(repoRoot, ...parts), 'utf8');

const loadKinds = () => import('../cycle.js');
const loadCycle = () => import('../cycle.js');
const loadCompose = () => import('../compose.js');
const loadCalendar = () => import('../calendar.js');

// 說明文件「允許值」那張表的第一欄。讀不到檔、找不到表，測試就失敗，不略過
function kindsInDoc() {
  const lines = read('templates', 'WEATHER_KIND.md').split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('## 允許值'));
  assert.ok(start >= 0, '說明文件裡找不到「允許值」');
  const values = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break;
    const m = /^\|\s*`([^`]+)`\s*\|/.exec(line);
    if (m) values.push(m[1]);
  }
  return values;
}

const SIX = ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog'];
// 不是「六個小寫字串之一」的寫法：全部都不收，也不替人去空白或轉小寫
const NOT_EXACT = ['mist', 'Rain', 'RAIN', ' rain', 'rain ', 'rain\n', 'ｒａｉｎ', '', 5, true, ['rain'], { kind: 'rain' }];
const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v) ?? String(v));

test('說明文件允許值那張表列的是六個', () => {
  assert.deepEqual(kindsInDoc(), SIX);
});

test('cycle.js 的 WEATHER_KINDS 和說明文件那張表一樣，而且是凍結的', async () => {
  const { WEATHER_KINDS } = await loadKinds();
  assert.deepEqual([...WEATHER_KINDS], kindsInDoc());
  assert.ok(Object.isFrozen(WEATHER_KINDS));
});

test('產生器的清單和說明文件那張表一樣', () => {
  const src = read('docs', 'shared', 'almanac', 'tools', 'build_floor_weather.py');
  const m = /^KINDS = \(([^)]*)\)/m.exec(src);
  assert.ok(m, '產生器裡找不到 KINDS');
  const values = [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]);
  assert.deepEqual(values, kindsInDoc());
});

test('cycle：清單項目的 kind 六個都收，null 也收；其他寫法一律丟錯', async () => {
  const { cycleWeatherAt } = await loadCycle();
  const at = (kind) => cycleWeatherAt(0, [{ state: 'a', weight: 1, kind }], 1);
  for (const kind of SIX) assert.equal(at(kind).kind, kind, kind);
  assert.equal(at(null).kind, null);
  for (const bad of NOT_EXACT) assert.throws(() => at(bad), TypeError, show(bad));
});

test('compose：固定天氣 fixed.kind 六個都收，其他寫法一律丟錯', async () => {
  const { checkConfig } = await loadCompose();
  for (const kind of SIX) assert.equal(checkConfig({ mode: 'fixed', fixed: { kind } }).fixed.kind, kind, kind);
  for (const bad of NOT_EXACT) assert.throws(() => checkConfig({ mode: 'fixed', fixed: { kind: bad } }), TypeError, show(bad));
});

test('compose：覆寫 overrides[].kind 六個都收，其他寫法一律丟錯', async () => {
  const { composeSnapshot } = await loadCompose();
  const T = Date.UTC(2027, 7, 20, 6, 0, 0);
  for (const kind of SIX) {
    const w = composeSnapshot(T, 22, { overrides: [{ level: 'story', kind, intensity: 0.5 }] }).weather;
    assert.equal(w.kind, kind, kind);
  }
  for (const bad of NOT_EXACT) {
    assert.throws(() => composeSnapshot(T, 22, { overrides: [{ level: 'story', kind: bad }] }), TypeError, show(bad));
  }
});

test('calendar：節日指定的天氣 weather.kind 六個都收，其他寫法一律丟錯', async () => {
  const { checkHolidays } = await loadCalendar();
  const holiday = (kind) => [{ id: 'x', date: { solar: [1, 2] }, weather: { kind } }];
  for (const kind of SIX) assert.doesNotThrow(() => checkHolidays(holiday(kind)), kind);
  for (const bad of NOT_EXACT) assert.throws(() => checkHolidays(holiday(bad)), TypeError, show(bad));
});

test('錯誤訊息列出的允許值就是這六個', async () => {
  const { cycleWeatherAt } = await loadCycle();
  assert.throws(() => cycleWeatherAt(0, [{ state: 'a', weight: 1, kind: 'mist' }], 1), (e) => e.message.includes(SIX.join('、')));
});
