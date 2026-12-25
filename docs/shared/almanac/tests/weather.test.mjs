// 天氣排程的純函式測試。只用 Node 內建測試，不開瀏覽器、不連網路。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

import { sunEclipticLonDeg, jstMidnight, AINCRAD_LAUNCH_MS } from '../../sky/sky-core.js';

// 每個測試各自載入，模組還不存在時逐項列出失敗
const load = () => import('../weather.js');
const WEATHER_URL = pathToFileURL(fileURLToPath(new URL('../weather.js', import.meta.url))).href;

const SEC = 1000;
const HOUR = 3600 * SEC;
const DAY = 24 * HOUR;
const SEED = 20221106;
const STORMY = { wetShare: 0.5, wetMinutes: [20, 60], stormShare: 1 };
const PLUM = { wetShare: 0.6, wetMinutes: [30, 120], stormShare: 0.3 };

// 節氣的太陽黃經，依序是立春、芒種、小暑、立秋、立冬
const TERMS = [
  { lon: 315, from: 'winter', to: 'spring' },
  { lon: 75, from: 'spring', to: 'plum' },
  { lon: 105, from: 'plum', to: 'summer' },
  { lon: 135, from: 'summer', to: 'autumn' },
  { lon: 225, from: 'autumn', to: 'winter' },
];

// 找太陽黃經剛好越過 lon 的那一刻：先一天一天掃，再二分逼近
function findTerm(year, lon) {
  const diff = (ms) => ((sunEclipticLonDeg(ms) - lon + 540) % 360) - 180;
  let t0 = Date.UTC(year, 0, 1);
  for (let i = 0; i < 400; i++) {
    const t1 = t0 + DAY;
    const a = diff(t0);
    const b = diff(t1);
    if (a < 0 && b >= 0 && Math.abs(a) < 10 && Math.abs(b) < 10) {
      let lo = t0;
      let hi = t1;
      for (let k = 0; k < 50; k++) {
        const mid = (lo + hi) / 2;
        if (diff(mid) < 0) lo = mid; else hi = mid;
      }
      return hi;
    }
    t0 = t1;
  }
  throw new Error(`找不到 ${year} 年黃經 ${lon}° 的時刻`);
}

const decimals4 = (x) => Math.abs(x * 1e4 - Math.round(x * 1e4)) < 1e-6;

// 偽隨機的時刻（不用 Math.random，結果每次相同）
function pickTimes(n, startMs, spanMs) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let h = (Math.imul(i + 1, 0x9e3779b1) >>> 0) / 4294967296;
    h = (Math.imul(Math.floor(h * 4294967296) ^ 0x85ebca6b, 0xc2b2ae35) >>> 0) / 4294967296;
    out.push(startMs + Math.floor(h * spanMs));
  }
  return out;
}

test('匯出的常數：五季參數和預設參數照規格且是凍結的', async () => {
  const w = await load();
  assert.deepEqual(w.DEFAULT_CLIMATE, { wetShare: 0.10, wetMinutes: [6, 25], stormShare: 0.10 });
  assert.ok(Object.isFrozen(w.DEFAULT_CLIMATE));
  assert.ok(Object.isFrozen(w.DEFAULT_CLIMATE.wetMinutes));
  assert.deepEqual(Object.keys(w.TOWER_CLIMATE).sort(), ['autumn', 'plum', 'spring', 'summer', 'winter']);
  assert.deepEqual(w.TOWER_CLIMATE.spring, { wetShare: 0.12, wetMinutes: [6, 25], stormShare: 0.05 });
  assert.deepEqual(w.TOWER_CLIMATE.plum, { wetShare: 0.60, wetMinutes: [30, 120], stormShare: 0.30 });
  assert.deepEqual(w.TOWER_CLIMATE.summer, { wetShare: 0.05, wetMinutes: [6, 25], stormShare: 0.50 });
  assert.deepEqual(w.TOWER_CLIMATE.autumn, { wetShare: 0.10, wetMinutes: [6, 25], stormShare: 0.08 });
  assert.deepEqual(w.TOWER_CLIMATE.winter, { wetShare: 0.08, wetMinutes: [10, 40], stormShare: 0.00 });
  assert.ok(Object.isFrozen(w.TOWER_CLIMATE));
  for (const c of Object.values(w.TOWER_CLIMATE)) {
    assert.ok(Object.isFrozen(c));
    assert.ok(Object.isFrozen(c.wetMinutes));
  }
});

// ─── 可重現 ───────────────────────────────────────────────────────────────────

test('可重現：同樣的輸入算兩次，結果完全相同', async () => {
  const w = await load();
  const from = Date.UTC(2026, 5, 10);
  const to = from + 5 * DAY;
  const a = w.weatherSpells(from, to, w.DEFAULT_CLIMATE, SEED);
  const b = w.weatherSpells(from, to, w.DEFAULT_CLIMATE, SEED);
  assert.ok(a.length > 5);
  assert.deepEqual(a, b);
  // 不給 climate 時用預設的 climateAt，也要可重現
  const c = w.weatherSpells(from, to, undefined, SEED);
  const d = w.weatherSpells(from, to, undefined, SEED);
  assert.deepEqual(c, d);
  assert.deepEqual(w.lightningBetween(from, to, PLUM, SEED), w.lightningBetween(from, to, PLUM, SEED));
});

test('和時區無關：四種 TZ 各跑一次，輸出逐字相同', async () => {
  const code = `
    const w = await import(${JSON.stringify(WEATHER_URL)});
    const t0 = Date.UTC(2027, 5, 3, 7, 30);
    const out = {
      seasons: [0, 40, 120, 160, 200, 260, 330].map((d) => w.seasonAt(t0 + d * 86400000)),
      climates: [0, 3, 40, 120, 200, 300].map((d) => w.climateAt(t0 + d * 86400000)),
      spells: w.weatherSpells(t0, t0 + 4 * 86400000, undefined, 777),
      at: w.weatherAt(t0 + 123456789, undefined, 777),
      lightning: w.lightningBetween(t0, t0 + 3 * 86400000, { wetShare: 0.6, wetMinutes: [30, 120], stormShare: 0.5 }, 777),
    };
    process.stdout.write(JSON.stringify({ off: new Date(0).getTimezoneOffset(), data: out }));
  `;
  const expectOffset = { UTC: 0, 'Asia/Hong_Kong': -480, 'Asia/Tokyo': -540, 'America/Los_Angeles': 480 };
  const results = {};
  for (const tz of Object.keys(expectOffset)) {
    const raw = execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      env: { ...process.env, TZ: tz },
      encoding: 'utf8',
    });
    const parsed = JSON.parse(raw);
    // 先確認這個行程真的用了指定的時區，不然比較沒有意義
    assert.equal(parsed.off, expectOffset[tz], `TZ=${tz} 沒有生效`);
    results[tz] = JSON.stringify(parsed.data);
  }
  const base = results.UTC;
  assert.ok(JSON.parse(base).spells.length > 10);
  assert.ok(JSON.parse(base).lightning.length > 0, '測試資料裡要有閃電才有比較的意義');
  for (const tz of Object.keys(results)) assert.equal(results[tz], base, `TZ=${tz} 和 UTC 不同`);
});

// ─── 跳著算和一路算 ──────────────────────────────────────────────────────────

test('跳著算和一路算相同：直接問某一刻，和從 30 天前逐天算過去一樣', async () => {
  const w = await load();
  // 涵蓋季節過渡的日子（立春前後），用預設的季節氣候
  const base = findTerm(2027, 315) - 20 * DAY;
  for (const t of pickTimes(25, base, 40 * DAY)) {
    const direct = w.weatherAt(t, undefined, SEED);
    let found = null;
    for (let day = jstMidnight(t) - 30 * DAY; day <= jstMidnight(t); day += DAY) {
      for (const s of w.weatherSpells(day, day + DAY, undefined, SEED)) {
        if (s.startMs <= t && t < s.endMs) found = s;
      }
    }
    assert.ok(found, `沒找到 ${t} 所在的段落`);
    assert.deepEqual(direct, { ...found, untilMs: found.endMs });
  }
});

test('weatherAt：多帶 untilMs，等於這一段的 endMs', async () => {
  const w = await load();
  const t = Date.UTC(2026, 8, 1, 3, 4, 5, 678);
  const at = w.weatherAt(t, PLUM, SEED);
  assert.deepEqual(Object.keys(at).sort(), ['endMs', 'fadeS', 'intensity', 'kind', 'startMs', 'untilMs']);
  assert.equal(at.untilMs, at.endMs);
  assert.ok(at.startMs <= t && t < at.endMs);
  // 剛好在段落交界：屬於後面那一段
  const next = w.weatherAt(at.endMs, PLUM, SEED);
  assert.equal(next.startMs, at.endMs);
});

test('climate 是函式時：收到的是那一天塔的 0 時，一天只問一次', async () => {
  const w = await load();
  const asked = [];
  const climate = (dayMs) => { asked.push(dayMs); return w.DEFAULT_CLIMATE; };
  const from = Date.UTC(2026, 2, 1, 5);
  w.weatherSpells(from, from + 3 * DAY, climate, SEED);
  assert.ok(asked.length >= 3 && asked.length <= 4);
  for (const ms of asked) assert.equal(ms, jstMidnight(ms), '傳進來的要是塔的 0 時');
  assert.equal(new Set(asked).size, asked.length);
});

// ─── 段落相接、數值範圍 ───────────────────────────────────────────────────────

test('段落相接：跨好幾天沒有重疊也沒有空隙，時刻都是整秒，塔的 0 時一定是交界', async () => {
  const w = await load();
  for (const climate of [w.DEFAULT_CLIMATE, PLUM, STORMY]) {
    const from = Date.UTC(2026, 6, 1, 3, 17, 9);
    const to = from + 12 * DAY + 5 * HOUR;
    const spells = w.weatherSpells(from, to, climate, SEED);
    assert.ok(spells.length > 12);
    assert.ok(spells[0].startMs <= from && from < spells[0].endMs);
    assert.ok(spells.at(-1).startMs < to && to <= spells.at(-1).endMs);
    for (let i = 0; i < spells.length; i++) {
      const s = spells[i];
      assert.ok(Number.isInteger(s.startMs / SEC) && Number.isInteger(s.endMs / SEC), '要取整到秒');
      assert.ok(s.endMs > s.startMs);
      if (i > 0) assert.equal(s.startMs, spells[i - 1].endMs);
    }
    const edges = new Set(spells.map((s) => s.startMs));
    for (let d = jstMidnight(from) + DAY; d < to; d += DAY) assert.ok(edges.has(d), '塔的 0 時要是段落交界');
  }
});

test('段落的種類、強度和淡入淡出都在範圍內', async () => {
  const w = await load();
  const from = Date.UTC(2026, 6, 1);
  const spells = w.weatherSpells(from, from + 60 * DAY, PLUM, SEED);
  const kinds = new Set();
  for (const s of spells) {
    kinds.add(s.kind);
    assert.ok(['clear', 'rain', 'storm'].includes(s.kind));
    if (s.kind === 'clear') assert.equal(s.intensity, 0);
    if (s.kind === 'rain') assert.ok(s.intensity >= 0.35 && s.intensity <= 0.8, `雨的強度 ${s.intensity}`);
    if (s.kind === 'storm') assert.ok(s.intensity >= 0.7 && s.intensity <= 1, `雷雨的強度 ${s.intensity}`);
    assert.ok(Number.isInteger(s.fadeS) && s.fadeS >= 60 && s.fadeS <= 120, `fadeS ${s.fadeS}`);
    assert.deepEqual(Object.keys(s).sort(), ['endMs', 'fadeS', 'intensity', 'kind', 'startMs']);
  }
  assert.deepEqual([...kinds].sort(), ['clear', 'rain', 'storm']);
});

test('邊界：wetShare 是 0 整塊都是晴，是 1 整塊都是濕', async () => {
  const w = await load();
  const from = Date.UTC(2026, 0, 1);
  const dry = w.weatherSpells(from, from + 10 * DAY, { wetShare: 0, wetMinutes: [6, 25], stormShare: 0.5 }, SEED);
  assert.ok(dry.every((s) => s.kind === 'clear' && s.intensity === 0));
  assert.equal(dry[0].startMs, jstMidnight(from));
  for (let i = 1; i < dry.length; i++) assert.equal(dry[i].startMs, dry[i - 1].endMs);

  const wet = w.weatherSpells(from, from + 10 * DAY, { wetShare: 1, wetMinutes: [6, 25], stormShare: 0.5 }, SEED);
  assert.ok(wet.every((s) => s.kind === 'rain' || s.kind === 'storm'));
  assert.ok(wet.some((s) => s.kind === 'rain') && wet.some((s) => s.kind === 'storm'));
  assert.ok(wet.length > 100);
  for (let i = 1; i < wet.length; i++) assert.equal(wet[i].startMs, wet[i - 1].endMs);
});

test('邊界：stormShare 是 0 沒有雷雨，是 1 濕的都是雷雨', async () => {
  const w = await load();
  const from = Date.UTC(2026, 0, 1);
  const none = w.weatherSpells(from, from + 20 * DAY, { wetShare: 0.5, wetMinutes: [10, 30], stormShare: 0 }, SEED);
  assert.ok(none.some((s) => s.kind === 'rain'));
  assert.ok(none.every((s) => s.kind !== 'storm'));
  const all = w.weatherSpells(from, from + 20 * DAY, STORMY, SEED);
  assert.ok(all.some((s) => s.kind === 'storm'));
  assert.ok(all.every((s) => s.kind !== 'rain'));
});

test('不同層不同雨：seedFor 得到不同整數，同一天的段落也不一樣', async () => {
  const w = await load();
  const seeds = [];
  for (let floor = 1; floor <= 100; floor++) seeds.push(w.seedFor(20221106, floor));
  assert.ok(seeds.every((s) => Number.isInteger(s)));
  assert.equal(new Set(seeds).size, 100);
  assert.equal(w.seedFor(20221106, 22), w.seedFor(20221106, 22));
  assert.notEqual(w.seedFor(1, 22), w.seedFor(2, 22));

  const from = Date.UTC(2026, 6, 1);
  const a = w.weatherSpells(from, from + DAY, PLUM, w.seedFor(20221106, 22));
  const b = w.weatherSpells(from, from + DAY, PLUM, w.seedFor(20221106, 23));
  assert.notDeepEqual(a, b);
});

// ─── 季節 ─────────────────────────────────────────────────────────────────────

test('seasonAt：切換點（節氣那天塔的 0 時）前後一天的值對', async () => {
  const w = await load();
  for (const year of [2026, 2027, 2028, 2030, 2035, 2040]) {
    for (const term of TERMS) {
      const t = findTerm(year, term.lon);
      const day = jstMidnight(t);
      assert.equal(w.seasonAt(day - DAY), term.from, `${year} 黃經 ${term.lon}° 前一天`);
      assert.equal(w.seasonAt(day - 1), term.from, `${year} 黃經 ${term.lon}° 前一天最後一刻`);
      assert.equal(w.seasonAt(day), term.to, `${year} 黃經 ${term.lon}° 當天 0 時`);
      assert.equal(w.seasonAt(day + DAY - 1), term.to, `${year} 黃經 ${term.lon}° 當天最後一刻`);
      assert.equal(w.seasonAt(day + DAY), term.to, `${year} 黃經 ${term.lon}° 後一天`);
    }
  }
});

test('seasonAt：一整年走一遍，五季照順序出現、沒有跳季', async () => {
  const w = await load();
  const runs = [];
  for (let d = Date.UTC(2027, 0, 1) - 9 * HOUR; d < Date.UTC(2028, 0, 1) - 9 * HOUR; d += DAY) {
    const s = w.seasonAt(d + 12 * HOUR);
    if (runs.at(-1) !== s) runs.push(s);
  }
  assert.deepEqual(runs, ['winter', 'spring', 'plum', 'summer', 'autumn', 'winter']);
});

test('climateAt：一天之內不變，帶 season 和三項參數', async () => {
  const w = await load();
  const day = jstMidnight(Date.UTC(2027, 7, 20));
  const a = w.climateAt(day);
  const b = w.climateAt(day + 23 * HOUR + 59 * 60 * SEC);
  assert.deepEqual(a, b);
  assert.deepEqual(Object.keys(a).sort(), ['season', 'stormShare', 'wetMinutes', 'wetShare']);
  assert.equal(a.season, 'autumn');
  assert.deepEqual({ wetShare: a.wetShare, wetMinutes: a.wetMinutes, stormShare: a.stormShare }, w.TOWER_CLIMATE.autumn);
});

test('climateAt：切換日前 3 天到後 3 天，wetShare 單調地從一季走到下一季，小數不超過 4 位', async () => {
  const w = await load();
  for (const year of [2027, 2029]) {
    for (const term of TERMS) {
      const day = jstMidnight(findTerm(year, term.lon));
      const oldC = w.TOWER_CLIMATE[term.from];
      const newC = w.TOWER_CLIMATE[term.to];
      const seq = [];
      for (let k = -5; k <= 5; k++) seq.push(w.climateAt(day + k * DAY + 12 * HOUR));

      for (let k = -5; k <= 5; k++) {
        const c = seq[k + 5];
        assert.equal(c.season, k < 0 ? term.from : term.to, `k=${k}`);
        assert.ok(decimals4(c.wetShare) && decimals4(c.stormShare), `k=${k} 小數超過 4 位`);
        assert.ok(c.wetMinutes.every(decimals4), `k=${k} wetMinutes 小數超過 4 位`);
        assert.ok(c.wetMinutes[0] <= c.wetMinutes[1]);
      }
      // 前 3 天以前是舊的一季，後 3 天以後是新的一季
      for (let k = -5; k <= -3; k++) assert.equal(seq[k + 5].wetShare, oldC.wetShare, `k=${k}`);
      for (let k = 3; k <= 5; k++) assert.equal(seq[k + 5].wetShare, newC.wetShare, `k=${k}`);
      // 中間嚴格單調
      const sign = Math.sign(newC.wetShare - oldC.wetShare);
      for (let k = -3; k < 3; k++) {
        const step = seq[k + 6].wetShare - seq[k + 5].wetShare;
        assert.equal(Math.sign(step), sign, `k=${k} 到 ${k + 1} 沒有單調`);
      }
      // 其他兩項參數也落在兩季之間
      for (const c of seq) {
        const lo = Math.min(oldC.stormShare, newC.stormShare);
        const hi = Math.max(oldC.stormShare, newC.stormShare);
        assert.ok(c.stormShare >= lo - 1e-9 && c.stormShare <= hi + 1e-9);
      }
    }
  }
});

test('climateAt：可以換成自己的季節表', async () => {
  const w = await load();
  const table = {};
  for (const [i, s] of ['spring', 'plum', 'summer', 'autumn', 'winter'].entries()) {
    table[s] = { wetShare: 0.2 + i / 100, wetMinutes: [5, 10 + i], stormShare: 0.1 };
  }
  const day = jstMidnight(Date.UTC(2027, 7, 20));
  const c = w.climateAt(day, table);
  assert.equal(c.season, 'autumn');
  assert.equal(c.wetShare, 0.23);
  assert.deepEqual(c.wetMinutes, [5, 13]);
});

// ─── 閃電 ─────────────────────────────────────────────────────────────────────

test('閃電：只出現在雷雨段落裡，亮度和距離在範圍內，時刻是整秒', async () => {
  const w = await load();
  const from = Date.UTC(2026, 6, 1);
  const to = from + 10 * DAY;
  const spells = w.weatherSpells(from, to, STORMY, SEED);
  const flashes = w.lightningBetween(from, to, STORMY, SEED);
  assert.ok(flashes.length > 100, `閃電太少：${flashes.length}`);
  for (const f of flashes) {
    assert.deepEqual(Object.keys(f).sort(), ['brightness', 'distanceM', 'ms']);
    assert.ok(Number.isInteger(f.ms / SEC));
    assert.ok(f.ms >= from && f.ms < to);
    const s = spells.find((x) => x.startMs <= f.ms && f.ms < x.endMs);
    assert.equal(s.kind, 'storm', `${f.ms} 不在雷雨裡`);
    assert.ok(f.brightness >= 0 && f.brightness <= 1);
    assert.ok(Number.isFinite(f.distanceM) && f.distanceM > 0 && f.distanceM < 20000);
  }
  // 沒有雷雨就沒有閃電
  assert.deepEqual(w.lightningBetween(from, to, { wetShare: 0.5, wetMinutes: [10, 30], stormShare: 0 }, SEED), []);
  assert.deepEqual(w.lightningBetween(from, to, { wetShare: 0, wetMinutes: [10, 30], stormShare: 1 }, SEED), []);
});

test('閃電：由早到晚排好，任兩道至少隔 4 秒，連續的雷雨段落交界也一樣', async () => {
  const w = await load();
  const from = Date.UTC(2026, 6, 1);
  // 整天都是雷雨，段落一個接一個，最容易在交界出問題
  const nonstop = { wetShare: 1, wetMinutes: [6, 10], stormShare: 1 };
  for (const climate of [STORMY, nonstop]) {
    const flashes = w.lightningBetween(from, from + 3 * DAY, climate, SEED);
    assert.ok(flashes.length > 100);
    for (let i = 1; i < flashes.length; i++) {
      assert.ok(flashes[i].ms - flashes[i - 1].ms >= 4 * SEC, `第 ${i} 道和前一道只隔 ${flashes[i].ms - flashes[i - 1].ms} 毫秒`);
    }
  }
});

test('閃電：同樣的輸入結果相同，種子不同結果不同', async () => {
  const w = await load();
  const from = Date.UTC(2026, 6, 1);
  const a = w.lightningBetween(from, from + 2 * DAY, STORMY, SEED);
  assert.deepEqual(a, w.lightningBetween(from, from + 2 * DAY, STORMY, SEED));
  assert.notDeepEqual(a, w.lightningBetween(from, from + 2 * DAY, STORMY, SEED + 1));
});

test('閃電：分兩段查和一次查的結果一樣（包括切在雷雨中間、切在閃電那一秒）', async () => {
  const w = await load();
  const from = Date.UTC(2026, 6, 1);
  const to = from + 3 * DAY;
  const whole = w.lightningBetween(from, to, STORMY, SEED);
  const cuts = [...pickTimes(15, from, 3 * DAY), whole[10].ms, whole[11].ms, whole[50].ms + 1, jstMidnight(from) + DAY];
  for (const m of cuts) {
    const joined = [...w.lightningBetween(from, m, STORMY, SEED), ...w.lightningBetween(m, to, STORMY, SEED)];
    assert.deepEqual(joined, whole, `在 ${m} 切開結果不同`);
  }
  // 逐小時查再串起來
  const hourly = [];
  for (let t = from; t < to; t += HOUR) hourly.push(...w.lightningBetween(t, t + HOUR, STORMY, SEED));
  assert.deepEqual(hourly, whole);
});

// ─── 參數錯誤 ─────────────────────────────────────────────────────────────────

test('參數錯誤：丟出說明清楚的錯誤，訊息裡有欄位名稱', async () => {
  const w = await load();
  const from = Date.UTC(2026, 6, 1);
  const bad = (climate, field) => {
    for (const fn of [
      () => w.weatherSpells(from, from + DAY, climate, SEED),
      () => w.weatherAt(from, climate, SEED),
      () => w.lightningBetween(from, from + DAY, climate, SEED),
    ]) {
      assert.throws(fn, (e) => (e instanceof TypeError || e instanceof RangeError) && e.message.includes(field),
        `${JSON.stringify(climate)} 應該丟出提到 ${field} 的錯誤`);
    }
  };
  const ok = { wetShare: 0.1, wetMinutes: [6, 25], stormShare: 0.1 };
  bad({ ...ok, wetShare: -0.1 }, 'wetShare');
  bad({ ...ok, wetShare: 1.01 }, 'wetShare');
  bad({ ...ok, wetShare: NaN }, 'wetShare');
  bad({ ...ok, wetShare: '0.1' }, 'wetShare');
  bad({ ...ok, wetShare: undefined }, 'wetShare');
  bad({ ...ok, wetMinutes: [0, 5] }, 'wetMinutes');
  bad({ ...ok, wetMinutes: [-3, 5] }, 'wetMinutes');
  bad({ ...ok, wetMinutes: [30, 6] }, 'wetMinutes');
  bad({ ...ok, wetMinutes: [6] }, 'wetMinutes');
  bad({ ...ok, wetMinutes: [6, 25, 40] }, 'wetMinutes');
  bad({ ...ok, wetMinutes: [NaN, 25] }, 'wetMinutes');
  bad({ ...ok, wetMinutes: '6-25' }, 'wetMinutes');
  bad({ ...ok, wetMinutes: undefined }, 'wetMinutes');
  bad({ ...ok, stormShare: 2 }, 'stormShare');
  bad({ ...ok, stormShare: -1 }, 'stormShare');
  bad({ ...ok, stormShare: null }, 'stormShare');
  // climate 是函式時，函式回傳的內容也要檢查
  bad(() => ({ ...ok, wetShare: 3 }), 'wetShare');
  bad(() => null, 'climate');
  bad(5, 'climate');
  bad('rain', 'climate');
});

test('參數錯誤：種子和時間不是有限數字、時間範圍反過來', async () => {
  const w = await load();
  const t = Date.UTC(2026, 6, 1);
  assert.throws(() => w.weatherAt(t, w.DEFAULT_CLIMATE, 1.5), (e) => e instanceof TypeError && /seed|種子/.test(e.message));
  assert.throws(() => w.weatherAt(t, w.DEFAULT_CLIMATE, '12'), (e) => e instanceof TypeError && /seed|種子/.test(e.message));
  assert.throws(() => w.weatherAt(t, w.DEFAULT_CLIMATE), (e) => e instanceof TypeError && /seed|種子/.test(e.message));
  assert.throws(() => w.weatherAt(NaN, w.DEFAULT_CLIMATE, SEED), (e) => e instanceof TypeError && /ms/.test(e.message));
  assert.throws(() => w.weatherSpells(t, NaN, w.DEFAULT_CLIMATE, SEED), (e) => e instanceof TypeError && /toMs/.test(e.message));
  assert.throws(() => w.weatherSpells('x', t, w.DEFAULT_CLIMATE, SEED), (e) => e instanceof TypeError && /fromMs/.test(e.message));
  assert.throws(() => w.weatherSpells(t + DAY, t, w.DEFAULT_CLIMATE, SEED), (e) => e instanceof RangeError && /toMs/.test(e.message));
  assert.throws(() => w.lightningBetween(t + DAY, t, w.DEFAULT_CLIMATE, SEED), RangeError);
  assert.throws(() => w.seedFor(1.5, 3), TypeError);
  assert.throws(() => w.seedFor(1, 'a'), TypeError);
  assert.throws(() => w.seasonAt(NaN), TypeError);
  // 空的時間範圍是合法的，回傳空陣列
  assert.deepEqual(w.weatherSpells(t, t, w.DEFAULT_CLIMATE, SEED), []);
  assert.deepEqual(w.lightningBetween(t, t, STORMY, SEED), []);
});

test('開服之前的日期也能算（區塊編號可以是負的）', async () => {
  const w = await load();
  const t = AINCRAD_LAUNCH_MS - 400 * DAY;
  const a = w.weatherSpells(t, t + 2 * DAY, PLUM, SEED);
  assert.ok(a.length > 2);
  assert.deepEqual(a, w.weatherSpells(t, t + 2 * DAY, PLUM, SEED));
  for (let i = 1; i < a.length; i++) assert.equal(a[i].startMs, a[i - 1].endMs);
});
