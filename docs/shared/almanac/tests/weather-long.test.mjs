// 天氣排程的長期比例測試：模擬 2 萬天，量濕的占比和每個小時的占比。
// 這一組比較慢（要多久寫在回報裡），其他測試在 weather.test.mjs。
import test from 'node:test';
import assert from 'node:assert/strict';

const load = () => import('../weather.js');

const SEC = 1000;
const HOUR = 3600 * SEC;
const DAY = 24 * HOUR;
const DAYS = 20000;
const CHUNK = 500;
const START = Date.UTC(2030, 0, 1) - 9 * HOUR; // 塔的 0 時
const SEED = 424242;

// 模擬 DAYS 天，回傳各種量到的占比
function simulate(w, climate, seed) {
  const hourWet = new Array(24).fill(0);
  let wet = 0;
  let storm = 0;
  let total = 0;
  for (let d = 0; d < DAYS; d += CHUNK) {
    const from = START + d * DAY;
    const to = from + CHUNK * DAY;
    for (const s of w.weatherSpells(from, to, climate, seed)) {
      const a = Math.max(s.startMs, from);
      const b = Math.min(s.endMs, to);
      total += b - a;
      if (s.kind === 'clear') continue;
      wet += b - a;
      if (s.kind === 'storm') storm += b - a;
      // 把這一段依塔的整點切開，記到各小時（塔的整點等於 UTC 的整點）
      for (let t = a; t < b;) {
        const hour = Math.floor((((t - START) % DAY) + DAY) % DAY / HOUR);
        const next = Math.min(b, t - (((t - START) % HOUR) + HOUR) % HOUR + HOUR);
        hourWet[hour] += next - t;
        t = next;
      }
    }
  }
  assert.equal(total, DAYS * DAY, '模擬的範圍要剛好填滿');
  return { wetShare: wet / total, stormOfWet: wet ? storm / wet : 0, hourly: hourWet.map((x) => x / (DAYS * HOUR)) };
}

test('長期比例：五季和預設參數，2 萬天的濕占比和設定差 1 個百分點以內', async () => {
  const w = await load();
  const cases = { default: w.DEFAULT_CLIMATE, ...w.TOWER_CLIMATE };
  const report = [];
  for (const [name, climate] of Object.entries(cases)) {
    const r = simulate(w, climate, SEED);
    report.push(`${name}: 濕 ${(r.wetShare * 100).toFixed(2)}%（設定 ${climate.wetShare * 100}%）、雷雨占濕 ${(r.stormOfWet * 100).toFixed(2)}%（設定 ${climate.stormShare * 100}%）`);
    assert.ok(Math.abs(r.wetShare - climate.wetShare) <= 0.01, `${name} 濕占比 ${r.wetShare}`);
    // 雷雨是「每一段濕」抽的，濕段落長度和種類無關，所以時間占比也該接近設定
    assert.ok(Math.abs(r.stormOfWet - climate.stormShare) <= 0.03, `${name} 雷雨占濕 ${r.stormOfWet}`);
  }
  console.log(report.join('\n'));
});

test('每個小時的比例：塔的 0 到 23 時，濕的占比都在設定的 ±1 個百分點內', async () => {
  const w = await load();
  const cases = { default: w.DEFAULT_CLIMATE, ...w.TOWER_CLIMATE };
  const report = [];
  for (const [name, climate] of Object.entries(cases)) {
    const { hourly } = simulate(w, climate, SEED + 7);
    const lo = Math.min(...hourly);
    const hi = Math.max(...hourly);
    report.push(`${name}: 每小時 ${(lo * 100).toFixed(2)}% ～ ${(hi * 100).toFixed(2)}%（設定 ${climate.wetShare * 100}%）`);
    hourly.forEach((x, h) => {
      assert.ok(Math.abs(x - climate.wetShare) <= 0.01, `${name} ${h} 時的濕占比 ${x}`);
    });
  }
  console.log(report.join('\n'));
});
