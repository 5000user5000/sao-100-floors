// S45 曆書接入。全部用真的共用模組算，只把時鐘換成指定時刻。
// ai_assisted: true · human_reviewed: false
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostAlmanac, bindAlmanac, weatherIdOf, HOLIDAY_NAMES, SEASON_NAMES, FLOOR } from './almanac.js';
import { WEATHERS } from './world-data.js';
import { WEATHER_EN } from './i18n-en.js';
import { FLOOR_WEATHER } from '../../shared/almanac/floor-weather.js';
import { DEFAULT_HOLIDAYS } from '../../shared/almanac/calendar.js';

const known = new Set(WEATHERS.map((w) => w.id));
const quiet = { warn() {}, error() {} };
const at = (text) => Date.parse(`${text}+09:00`);

async function open(ms, seen = []) {
  let t = ms;
  const mounts = await hostAlmanac({ clock: () => t, log: quiet });
  const link = bindAlmanac(mounts, known, (day) => seen.push(day));
  return { seen, link, mounts, set: (v) => { t = v; } };
}

test('共用清單裡第 15 層的每一種天氣，本層都畫得出來，也有英文名', () => {
  const list = FLOOR_WEATHER[FLOOR].map((w) => w.state);
  assert.deepEqual([...list].sort(), [...known].sort());
  for (const id of list) assert.ok(WEATHER_EN[id]?.name, id);
});

test('平常照本層清單，同一時刻不管何時開頁都一樣', async () => {
  for (const day of ['2026-11-03T08:10:00', '2027-02-20T21:40:00', '2027-08-15T13:05:00']) {
    const a = await open(at(day)), b = await open(at(day));
    assert.equal(a.seen.length, 1);
    assert.equal(a.seen[0].snap.weather.source, 'cycle');
    assert.equal(a.seen[0].id, a.seen[0].snap.weather.shown);
    assert.equal(a.seen[0].id, b.seen[0].id);
    a.link.dispose(); b.link.dispose();
  }
});

test('聖誕指定雪：本層沒有雪，照本層自己的清單，節日仍然顯示', async () => {
  const ids = new Set();
  for (let h = 0; h < 72; h += 3) {
    const a = await open(at('2026-12-24T00:10:00') + h * 3600e3), day = a.seen[0];
    assert.equal(day.snap.weather.kind, 'snow');
    assert.deepEqual(day.holidays, ['christmas']);
    assert.ok(known.has(day.id), String(day.id));
    assert.equal(day.id, a.mounts.own.now().weather.shown);
    ids.add(day.id); a.link.dispose();
  }
  assert.ok(ids.size > 1, '整個聖誕期間不該固定成一種天氣');
});

test('其他節日指定的天氣換成本層的天氣', async () => {
  const cases = [['2027-01-01T12:00:00', 'new-year', 'crisp_fjord_sun'], ['2027-04-05T12:00:00', 'qingming', 'squall_showers']];
  for (const [when, holiday, id] of cases) {
    const a = await open(at(when));
    assert.ok(a.seen[0].holidays.includes(holiday), when);
    assert.equal(a.seen[0].id, id);
    a.link.dispose();
  }
});

test('本層畫不出來的天氣回傳 null，不會亂套', () => {
  assert.equal(weatherIdOf({ kind: 'snow', shown: null }, known), null);
  assert.equal(weatherIdOf({ kind: null, shown: 'renamed_later' }, known), null);
  assert.equal(weatherIdOf({ kind: 'toString', shown: null }, known), null);
  assert.equal(weatherIdOf(null, known), null);
});

test('幾分鐘後換天氣：到了那一刻真的是要等的天氣，前一分鐘還不是', async () => {
  let checked = 0;
  for (let i = 0; i < 400 && checked < 6; i++) {
    const t = at('2026-10-05T00:07:00') + i * 1800e3, a = await open(t);
    if (a.seen[0].id === 'gale_overcast') {
      const min = a.link.minutesUntil((id) => id !== 'gale_overcast');
      assert.ok(min > 0);
      a.set(t + min * 60e3 + 1000);
      assert.notEqual(weatherIdOf(a.mounts.main.now().weather, known), 'gale_overcast');
      a.set(t + (min - 1) * 60e3 - 1000);
      assert.equal(weatherIdOf(a.mounts.main.now().weather, known), 'gale_overcast');
      checked++;
    }
    a.link.dispose();
  }
  assert.equal(checked, 6);
});

test('曆書關掉時不出聲，天氣維持本層原本的', () => {
  const off = { enabled: false, now: () => null, subscribe: () => () => {}, forecast: () => [] }, seen = [];
  const link = bindAlmanac({ main: off }, known, (d) => seen.push(d));
  assert.equal(link.enabled, false);
  assert.equal(link.minutesUntil(() => true), null);
  assert.equal(seen.length, 0);
  link.dispose();
});

test('每個預設節日和季節都有中英文名', () => {
  for (const h of DEFAULT_HOLIDAYS) assert.equal(HOLIDAY_NAMES[h.id]?.length, 2, h.id);
  for (const s of ['spring', 'plum', 'summer', 'autumn', 'winter']) assert.equal(SEASON_NAMES[s]?.length, 2);
});
