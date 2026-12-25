// 曆書服務搭配「真的」合成函式的測試：覆寫的參數很奇怪時，now() 不能回 null；從目前場景讀曆書。
// almanac.test.mjs 用假的合成函式，驗不到合成那一側的規則，所以這裡另外接真的。
// 執行：node --test docs/shared/shell/tests/almanac-real.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { createScope } from '../scope.js';
import { composeSnapshot, forecast, checkConfig } from '../../almanac/compose.js';
import { lightningBetween } from '../../almanac/weather.js';

const load = () => import('../services/almanac.js');

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
// 2027-08-20 15:00 JST：沒有節日，排程是一般的天氣
const T0 = Date.UTC(2027, 7, 20, 6, 0, 0);
const FLOOR = 22;

// 假的時鐘和計時器，真的合成函式；compose 可以換成包過的版本
async function makeEnv({ compose = composeSnapshot, lightning = lightningBetween, towerSeed = 7, floorWeather = {} } = {}) {
  const { createAlmanacService } = await load();
  const env = { t: T0, warnings: [], pending: [] };
  let nextId = 1;
  env.timers = {
    setTimeout(fn, ms) { const id = nextId++; env.pending.push({ id, fn, at: env.t + ms }); return id; },
    clearTimeout(id) { env.pending = env.pending.filter((p) => p.id !== id); },
  };
  env.run = () => {
    env.pending.sort((a, b) => a.at - b.at);
    const next = env.pending.shift();
    assert.ok(next, '沒有等待中的計時器');
    env.t = Math.max(env.t, next.at);
    next.fn();
  };
  env.log = { info() {}, error() {}, warn: (...args) => env.warnings.push(args.map(String).join(' ')) };
  env.service = createAlmanacService({
    compose, forecast, checkConfig, lightning, floorWeather,
    clock: () => env.t, timers: env.timers, log: env.log, towerSeed,
  });
  env.mount = (config = {}, floor = FLOOR) => env.service.forMount({ floor, config, scope: createScope('test') });
  return env;
}

// ─── fadeS: 0 是合法的：馬上切換，不淡入 ──────────────────────────────────────

test('override({ fadeS: 0 })：快照的天氣馬上是覆寫的那一種，強度是指定的值，淡入是 0，沒有警告', async () => {
  const env = await makeEnv();
  const almanac = env.mount();
  const off = almanac.override({ kind: 'storm', intensity: 0.8, fadeS: 0 });
  const snap = almanac.now();
  assert.ok(snap, 'now() 不能是 null');
  assert.equal(snap.weather.kind, 'storm');
  assert.equal(snap.weather.intensity, 0.8);
  assert.equal(snap.weather.fadeS, 0);
  assert.equal(snap.weather.source, 'story');
  assert.equal(env.warnings.length, 0, env.warnings.join('\n'));
  off();
  assert.equal(almanac.now().weather.source, 'schedule');
});

test('override({ fadeS: 0 })：已經有快照（有人訂閱）的場景也讀得到新的，之後的重算正常', async () => {
  const env = await makeEnv();
  const almanac = env.mount();
  const seen = [];
  almanac.subscribe((snap) => seen.push(snap));
  assert.equal(seen.length, 1);
  const off = almanac.override({ kind: 'snow', intensity: 0.5, fadeS: 0 });
  assert.equal(almanac.now().weather.kind, 'snow');
  assert.equal(seen.at(-1).weather.kind, 'snow');
  assert.equal(seen.at(-1).weather.fadeS, 0);
  env.run();
  env.run();
  assert.equal(almanac.now().weather.kind, 'snow');
  off();
  assert.equal(seen.at(-1).weather.source, 'schedule');
  assert.equal(env.warnings.length, 0, env.warnings.join('\n'));
});

// ─── 壞的參數：當成沒有給，now() 不能回 null ──────────────────────────────────

test('fadeS 是負數、NaN、字串、Infinity、null：當成沒有給（用預設的淡入），同一次掛載只記一次警告', async () => {
  for (const bad of [-1, Number.NaN, '5', Infinity, null, {}]) {
    const env = await makeEnv();
    const almanac = env.mount();
    almanac.override({ kind: 'storm', intensity: 0.7, fadeS: bad });
    const snap = almanac.now();
    assert.ok(snap, `fadeS=${String(bad)} 時 now() 是 null`);
    assert.equal(snap.weather.kind, 'storm');
    assert.equal(snap.weather.fadeS, 20, `fadeS=${String(bad)} 要用預設的淡入`);
    assert.equal(snap.weather.source, 'story');
    // 再下一筆壞的：警告不重複
    almanac.override({ kind: 'rain', fadeS: bad });
    assert.equal(almanac.now().weather.kind, 'rain');
    assert.equal(env.warnings.filter((w) => w.includes('fadeS')).length, 1, `fadeS=${String(bad)}：${env.warnings.join('\n')}`);
  }
  // 沒寫 fadeS 不算壞的，不警告
  const env = await makeEnv();
  const almanac = env.mount();
  almanac.override({ kind: 'storm' });
  assert.equal(almanac.now().weather.fadeS, 20);
  assert.equal(env.warnings.length, 0);
});

test('override：六種分類都收，快照的 kind 就是給的那一種；mist 不收', async () => {
  for (const kind of ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog']) {
    const env = await makeEnv();
    const almanac = env.mount();
    almanac.override({ kind, intensity: 0.5 });
    assert.equal(almanac.now().weather.kind, kind, kind);
    assert.equal(almanac.now().weather.source, 'story', kind);
    assert.equal(env.warnings.length, 0, env.warnings.join('\n'));
  }
  const env = await makeEnv();
  const almanac = env.mount();
  almanac.override({ kind: 'mist', intensity: 0.5 });
  assert.equal(almanac.now().weather.source, 'schedule');
  assert.equal(env.warnings.length, 1);
});

test('visibilityM 是 0、負數、NaN、字串：當成沒有能見度；正的照用', async () => {
  for (const bad of [0, -5, Number.NaN, '300', null]) {
    const env = await makeEnv();
    const almanac = env.mount();
    almanac.override({ kind: 'fog', visibilityM: bad });
    const snap = almanac.now();
    assert.ok(snap, `visibilityM=${String(bad)} 時 now() 是 null`);
    assert.equal(snap.weather.kind, 'fog');
    assert.equal(snap.weather.visibilityM, null);
  }
  const env = await makeEnv();
  const almanac = env.mount();
  almanac.override({ kind: 'fog', visibilityM: 250 });
  assert.equal(almanac.now().weather.visibilityM, 250);
});

test('intensity 超出範圍或不是數字：夾到 0～1，沒給或壞掉用預設（晴是 0，其他是 1）', async () => {
  const env = await makeEnv();
  const almanac = env.mount();
  const intensityOf = (spec) => { const off = almanac.override(spec); const v = almanac.now().weather.intensity; off(); return v; };
  assert.equal(intensityOf({ kind: 'rain', intensity: 5 }), 1);
  assert.equal(intensityOf({ kind: 'rain', intensity: -3 }), 0);
  assert.equal(intensityOf({ kind: 'rain', intensity: 0.4 }), 0.4);
  assert.equal(intensityOf({ kind: 'storm', intensity: Number.NaN }), 1);
  assert.equal(intensityOf({ kind: 'storm', intensity: '0.5' }), 1);
  assert.equal(intensityOf({ kind: 'clear', intensity: Number.NaN }), 0);
  assert.equal(intensityOf({ kind: 'clear' }), 0);
});

test('untilMs 是過去的時間：這筆覆寫已經過期，天氣照排程；是壞值就當作沒有期限', async () => {
  const env = await makeEnv();
  const almanac = env.mount();
  const off = almanac.override({ kind: 'storm', untilMs: T0 - 1000 });
  const snap = almanac.now();
  assert.ok(snap);
  assert.equal(snap.weather.source, 'schedule');
  off();
  // 未來的期限：照用，untilMs 帶出來
  almanac.override({ kind: 'storm', untilMs: T0 + 5 * MIN });
  assert.equal(almanac.now().weather.source, 'story');
  assert.equal(almanac.now().weather.untilMs, T0 + 5 * MIN);
  // 壞值
  for (const bad of [Number.NaN, 'x', null, Infinity]) {
    const e = await makeEnv();
    const a = e.mount();
    a.override({ kind: 'rain', untilMs: bad });
    assert.equal(a.now().weather.source, 'story', `untilMs=${String(bad)}`);
    assert.equal(a.now().weather.untilMs, null);
  }
});

test('每一種怪參數的覆寫之後：不丟錯、now() 不是 null、訂閱和計時器重算正常、預報照常', async () => {
  const weird = [
    { kind: 'storm', fadeS: 0 },
    { kind: 'storm', fadeS: -1 },
    { kind: 'storm', fadeS: Number.NaN },
    { kind: 'storm', fadeS: '3' },
    { kind: 'rain', visibilityM: 0 },
    { kind: 'rain', visibilityM: -10 },
    { kind: 'snow', intensity: 99 },
    { kind: 'snow', intensity: -99 },
    { kind: 'fog', untilMs: 1 },
    { kind: 'fog', untilMs: Number.NaN },
    { kind: 'clear', intensity: 'x', fadeS: -5, visibilityM: -1, untilMs: 'y', reason: 5 },
    { kind: 'storm', fadeS: 0, intensity: 1, visibilityM: 1, untilMs: T0 + HOUR, reason: 'boss' },
  ];
  for (const spec of weird) {
    const env = await makeEnv();
    const almanac = env.mount();
    let release;
    assert.doesNotThrow(() => { release = almanac.override(spec); }, JSON.stringify(spec));
    assert.ok(almanac.now(), `${JSON.stringify(spec)} 之後 now() 是 null`);
    const seen = [];
    almanac.subscribe((snap) => seen.push(snap));
    assert.ok(seen[0], '訂閱當下要給快照');
    assert.doesNotThrow(() => { env.run(); env.run(); }, JSON.stringify(spec));
    assert.ok(almanac.now());
    assert.ok(Array.isArray(almanac.forecast({ hours: 6 })) && almanac.forecast({ hours: 6 }).length > 0);
    assert.doesNotThrow(() => release());
    assert.ok(almanac.now());
    assert.equal(almanac.now().weather.source !== 'story', true, '解除之後要回到排程');
  }
});

// ─── 合成丟錯時的退路 ─────────────────────────────────────────────────────────

// 帶 reason 'poison' 的覆寫會讓合成丟錯，用來模擬「不管什麼原因合成不接受這一筆」
const poisonCompose = (ms, floor, options) => {
  if ((options?.overrides ?? []).some((o) => o.reason === 'poison')) throw new TypeError('overrides 的內容不合格');
  return composeSnapshot(ms, floor, options);
};
const GOOD = { kind: 'rain', intensity: 0.5, reason: 'ok' };
const POISON = { kind: 'storm', intensity: 1, reason: 'poison' };

test('退路：合成丟錯時先拿掉最後加進來的那一筆；那一筆的解除函式變成沒有作用', async () => {
  const env = await makeEnv({ compose: poisonCompose });
  const almanac = env.mount();
  const offGood = almanac.override(GOOD);
  const offPoison = almanac.override(POISON);
  const snap = almanac.now();
  assert.ok(snap, 'now() 不能是 null');
  assert.equal(snap.weather.kind, 'rain', '前一筆沒問題的覆寫還在');
  assert.equal(snap.weather.source, 'story');
  assert.equal(env.warnings.length, 1, env.warnings.join('\n'));
  assert.doesNotThrow(() => offPoison());
  assert.equal(almanac.now().weather.kind, 'rain', '解除壞的那一筆不會影響好的');
  offGood();
  assert.equal(almanac.now().weather.source, 'schedule');
  assert.equal(env.warnings.length, 1, '之後不再警告');
});

test('退路：拿掉最後一筆還是丟錯，就不帶任何覆寫算一次，不回 null', async () => {
  const env = await makeEnv({ compose: poisonCompose });
  const almanac = env.mount();
  almanac.override(POISON);
  almanac.override(GOOD);
  const snap = almanac.now();
  assert.ok(snap);
  assert.equal(snap.weather.source, 'schedule');
  assert.equal(env.warnings.length, 1, env.warnings.join('\n'));
  // 之後的算法不再受那些壞覆寫影響
  assert.equal(almanac.now().weather.source, 'schedule');
  assert.equal(env.warnings.length, 1);
});

test('退路：已經有快照、有訂閱者的時候加了壞的覆寫，訂閱和事件不停擺', async () => {
  const env = await makeEnv({ compose: poisonCompose });
  const almanac = env.mount();
  const changes = [];
  const hours = [];
  almanac.subscribe((snap) => changes.push(snap));
  almanac.on('clock.hour', (e) => hours.push(e));
  assert.equal(changes.length, 1);
  almanac.override(GOOD);
  assert.equal(changes.at(-1).weather.kind, 'rain');
  almanac.override(POISON);
  assert.ok(almanac.now());
  assert.equal(changes.at(-1).weather.kind, 'rain', '壞的拿掉之後仍然是好的那一筆');
  // 時間往下一個整點走：整點事件照發，快照照樣重算
  env.t = Math.floor(env.t / HOUR) * HOUR + HOUR;
  env.run();
  assert.equal(hours.length, 1);
  assert.equal(hours[0].ms, env.t);
  assert.ok(almanac.now());
  assert.equal(env.warnings.length, 1, env.warnings.join('\n'));
});

test('退路：不是覆寫的問題（拿光覆寫也丟錯）時維持原本的行為，不吞掉錯', async () => {
  const env = await makeEnv({ compose: () => { throw new Error('合成壞了'); } });
  const almanac = env.mount();
  assert.equal(almanac.now(), null);
  assert.ok(env.warnings.some((w) => w.includes('曆書合成出錯')), env.warnings.join('\n'));
});

test('退路：合成暫時整個壞掉（和覆寫無關）時，不白白拿掉玩家的覆寫；恢復之後覆寫還在', async () => {
  let broken = false;
  const flaky = (ms, floor, options) => {
    if (broken) throw new Error('暫時壞掉');
    return composeSnapshot(ms, floor, options);
  };
  const env = await makeEnv({ compose: flaky });
  const almanac = env.mount();
  almanac.override(GOOD);
  almanac.override({ kind: 'storm', intensity: 1 });
  assert.equal(almanac.now().weather.kind, 'storm');
  broken = true;
  assert.doesNotThrow(() => almanac.now(), '合成壞掉時也不丟出來');
  assert.doesNotThrow(() => almanac.now());
  broken = false;
  assert.equal(almanac.now().weather.kind, 'storm', '壞掉期間的覆寫沒有被拿掉');
  assert.equal(env.warnings.filter((w) => w.includes('拿掉')).length, 0, env.warnings.join('\n'));
});

// ─── 從目前場景讀曆書（開發分頁和 window.__shell.almanac）─────────────────────

test('從目前場景讀：下了劇情覆寫之後快照來源是劇情，解除之後恢復', async () => {
  const { readAlmanacNow, readAlmanacForecast } = await load();
  const env = await makeEnv();
  const scene = { floor: FLOOR, scene: 'town', almanac: env.mount() };
  assert.equal(readAlmanacNow(scene).weather.source, 'schedule');
  const off = scene.almanac.override({ kind: 'storm', intensity: 0.9, reason: 'boss' });
  assert.equal(readAlmanacNow(scene).weather.source, 'story');
  assert.equal(readAlmanacNow(scene).weather.kind, 'storm');
  off();
  assert.equal(readAlmanacNow(scene).weather.source, 'schedule');
  // 預報照服務現在的行為（不算覆寫）：和場景自己的預報一樣
  assert.deepEqual(readAlmanacForecast(scene, 6), scene.almanac.forecast({ hours: 6 }));
  assert.ok(readAlmanacForecast(scene, 6).length > 0);
});

test('從目前場景讀：預報的小時數照傳；沒給用預設', async () => {
  const { readAlmanacForecast } = await load();
  const calls = [];
  const scene = { almanac: { enabled: true, now: () => null, forecast: (arg) => { calls.push(arg); return [{ kind: 'clear' }]; } } };
  assert.deepEqual(readAlmanacForecast(scene, 12), [{ kind: 'clear' }]);
  assert.deepEqual(calls[0], { hours: 12 });
  readAlmanacForecast(scene);
  assert.deepEqual(calls[1], { hours: undefined });
});

test('從目前場景讀：描述檔的曆書設定寫錯、場景裡退回預設運作時，讀得到快照（不是 null）', async () => {
  const { readAlmanacNow } = await load();
  const env = await makeEnv();
  // 以前的做法：直接拿描述檔的原始設定去算，設定寫錯就丟錯、顯示「沒有接曆書」
  const bad = { weather: 'bad' };
  assert.throws(() => env.service.snapshot(FLOOR, bad));
  // 換層流程的做法：檢查丟錯就當成沒有設定，場景照常運作
  let config = {};
  try { config = env.service.checkConfig(bad); } catch { config = {}; }
  const scene = { floor: FLOOR, almanac: env.mount(config) };
  const snap = readAlmanacNow(scene);
  assert.ok(snap);
  assert.equal(snap.floor, FLOOR);
});

test('從目前場景讀：換到別的場景之後讀到的是新場景的', async () => {
  const { readAlmanacNow } = await load();
  const env = await makeEnv();
  const a = { floor: 22, almanac: env.mount({}, 22) };
  const b = { floor: 80, almanac: env.mount({}, 80) };
  a.almanac.override({ kind: 'storm', reason: 'a' });
  assert.equal(readAlmanacNow(a).floor, 22);
  assert.equal(readAlmanacNow(a).weather.source, 'story');
  assert.equal(readAlmanacNow(b).floor, 80);
  assert.equal(readAlmanacNow(b).weather.source, 'schedule', '別的場景的覆寫不會跑過來');
});

test('從目前場景讀：沒有場景、場景關掉曆書、沒有這個欄位時，回 null 和空陣列；出錯也只是 null', async () => {
  const { readAlmanacNow, readAlmanacForecast } = await load();
  const env = await makeEnv();
  const off = { almanac: env.mount(false) };
  for (const scene of [null, undefined, {}, off, { almanac: null }, { almanac: 'x' }]) {
    assert.equal(readAlmanacNow(scene), null);
    assert.deepEqual(readAlmanacForecast(scene, 6), []);
  }
  // 讀的時候丟錯：記警告，回 null 和空陣列，不丟出去
  const warnings = [];
  const log = { warn: (...a) => warnings.push(a.join(' ')) };
  const broken = { almanac: { enabled: true, now() { throw new Error('壞了'); }, forecast() { throw new Error('壞了'); } } };
  assert.equal(readAlmanacNow(broken, { log }), null);
  assert.deepEqual(readAlmanacForecast(broken, 6, { log }), []);
  assert.equal(warnings.length, 2);
});

// ─── 訂閱者在回呼裡又要求重算：用真的合成函式重現 ──────────────────────────────

// 2026-12-22 11:59:59.980 JST，前進 20 毫秒到中午
const NOON_EVE = Date.UTC(2026, 11, 22, 2, 59, 59, 980);

test('真的合成：整點的回呼裡下覆寫，這個整點只收到一次，計時器最多一個，離場後沒有', async () => {
  const env = await makeEnv();
  env.t = NOON_EVE;
  const scope = createScope('test');
  const almanac = env.service.forMount({ floor: 80, config: {}, scope });
  const hours = [];
  let overridden = false;
  almanac.on('clock.hour', (e) => {
    hours.push(e.hour);
    if (!overridden) { overridden = true; almanac.override({ kind: 'snow', intensity: 0.6 }); }
  });
  env.run();
  assert.deepEqual(hours, [12]);
  assert.ok(env.pending.length <= 1, `計時器 ${env.pending.length} 個`);
  await scope.close();
  assert.deepEqual(env.pending, []);
});

test('真的合成：甲收到雨就改雪，甲、乙順序一樣、最後都是雪，和 now() 一致', async () => {
  const env = await makeEnv();
  const almanac = env.mount({}, 80);
  almanac.override({ kind: 'clear', intensity: 0 });
  const a = [];
  const b = [];
  almanac.subscribe((snap) => {
    a.push(snap.weather.kind);
    if (snap.weather.kind === 'rain') almanac.override({ kind: 'snow', intensity: 0.6 });
  });
  almanac.subscribe((snap) => b.push(snap.weather.kind));
  almanac.override({ kind: 'rain', intensity: 0.6 });
  assert.deepEqual(a, ['clear', 'rain', 'snow']);
  assert.deepEqual(b, ['clear', 'rain', 'snow']);
  assert.equal(almanac.now().weather.kind, 'snow');
  assert.ok(env.pending.length <= 1);
});

test('真的合成：最後一個訂閱者在整點回呼裡取消自己，之後零個計時器', async () => {
  const env = await makeEnv();
  env.t = NOON_EVE;
  const almanac = env.mount({}, 80);
  const hours = [];
  const off = almanac.on('clock.hour', (e) => { hours.push(e.hour); off(); });
  env.run();
  assert.deepEqual(hours, [12]);
  assert.deepEqual(env.pending, []);
});

test('真的合成：只改 fadeS 也會通知', async () => {
  const env = await makeEnv();
  const almanac = env.mount({}, 80);
  const seen = [];
  almanac.subscribe((snap) => seen.push(`${snap.weather.kind}/${snap.weather.fadeS}`));
  almanac.override({ kind: 'rain', intensity: 0.6, fadeS: 2 });
  almanac.override({ kind: 'rain', intensity: 0.6, fadeS: 25 });
  assert.deepEqual(seen.slice(-2), ['rain/2', 'rain/25']);
  assert.equal(almanac.now().weather.fadeS, 25);
});

// ─── 閃電：合成後是雷雨就有閃電，不管那一段雷雨是哪裡來的 ─────────────────────────

// 跑到指定的時刻，回傳醒來的次數
const runUntil = (env, end) => { let n = 0; while (env.pending.length && env.t < end) { env.run(); n += 1; } return n; };
const stormAt = (ms, floor, towerSeed, config = {}) => composeSnapshot(ms, floor, { towerSeed, config, overrides: [] }).weather.kind === 'storm';

async function flashesOver({ from, hours, floor = FLOOR, towerSeed = 1, config = {}, before }) {
  const env = await makeEnv({ towerSeed });
  env.t = from;
  const almanac = env.mount(config, floor);
  const got = [];
  almanac.on('weather.lightning', (e) => got.push(e));
  before?.(almanac, env);
  const wakes = runUntil(env, from + hours * HOUR);
  return { env, almanac, got, wakes };
}

test('萬聖節 48 小時（2026 年、第 80 層、種子 1）：雷雨的時間有閃電，晴的時間沒有', async () => {
  const from = Date.UTC(2026, 9, 30, 15, 0, 0); // 10/31 00:00 JST
  const { got } = await flashesOver({ from, hours: 48, floor: 80, towerSeed: 1 });
  assert.ok(got.length > 1000, `萬聖節 48 小時只有 ${got.length} 道閃電`);
  for (const e of got) assert.equal(stormAt(e.ms, 80, 1), true, `${e.ms} 不是雷雨卻發了閃電`);
  assert.equal(new Set(got.map((e) => e.ms)).size, got.length, '同一道閃電不重複發');
});

test('愚人節的雷雨時段有閃電（2026 年、第 80 層、種子 1）', async () => {
  const from = Date.UTC(2026, 2, 31, 15, 0, 0); // 4/1 00:00 JST
  const { got } = await flashesOver({ from, hours: 48, floor: 80, towerSeed: 1 });
  assert.ok(got.length > 1000, `愚人節 48 小時只有 ${got.length} 道閃電`);
  for (const e of got) assert.equal(stormAt(e.ms, 80, 1), true);
});

test('冬天下劇情的雷雨覆寫：一小時有閃電，交還之後沒有', async () => {
  const from = Date.UTC(2027, 0, 10, 3, 0, 0); // 冬天 1/10 12:00 JST，沒有節日
  const { got, env, almanac } = await flashesOver({ from, hours: 0.001 });
  assert.deepEqual(got, []);
  const off = almanac.override({ kind: 'storm', intensity: 1 });
  runUntil(env, env.t + HOUR);
  assert.ok(got.length > 100, `一小時只有 ${got.length} 道閃電`);
  off();
  const n = got.length;
  runUntil(env, env.t + 10 * MIN);
  assert.equal(got.length, n, '交還之後沒有閃電');
});

test('樓層固定的雷雨有閃電', async () => {
  const from = Date.UTC(2027, 0, 10, 3, 0, 0);
  const { got } = await flashesOver({ from, hours: 1, config: { mode: 'fixed', fixed: { kind: 'storm', intensity: 1 } } });
  assert.ok(got.length > 100, `一小時只有 ${got.length} 道閃電`);
});

test('樓層自訂氣候的雷雨有閃電', async () => {
  const from = Date.UTC(2027, 0, 10, 3, 0, 0);
  const { got } = await flashesOver({ from, hours: 2, config: { climate: { wetShare: 1, wetMinutes: [30, 60], stormShare: 1 } } });
  assert.ok(got.length > 100, `兩小時只有 ${got.length} 道閃電`);
});

test('晴天有人訂閱閃電：計時器不會被候選時刻一直叫醒，一道都不發', async () => {
  const from = Date.UTC(2027, 0, 10, 3, 0, 0);
  const calls = [];
  const env = await makeEnv({ towerSeed: 1, lightning: (...a) => { calls.push(a); return lightningBetween(...a); } });
  env.t = from;
  const almanac = env.mount({ mode: 'fixed', fixed: { kind: 'clear' } });
  const got = [];
  almanac.on('weather.lightning', (e) => got.push(e));
  const wakes = runUntil(env, from + 10 * MIN);
  assert.deepEqual(got, []);
  assert.ok(wakes <= 11, `10 分鐘醒了 ${wakes} 次`);
  assert.equal(calls.length, wakes + 1, '每次醒來查一次閃電');
});

test('沒有人訂閱閃電時，不查閃電', async () => {
  const calls = [];
  const env = await makeEnv({ towerSeed: 1, lightning: (...a) => { calls.push(a); return lightningBetween(...a); } });
  env.t = Date.UTC(2027, 0, 10, 3, 0, 0);
  const almanac = env.mount({ mode: 'fixed', fixed: { kind: 'storm', intensity: 1 } });
  almanac.subscribe(() => {});
  almanac.on('clock.hour', () => {});
  runUntil(env, env.t + 30 * MIN);
  assert.equal(calls.length, 0);
});

test('預設排程本來就是雷雨的時段：閃電的時刻和改之前完全一樣', async () => {
  const { weatherSpells, seedFor } = await import('../../almanac/weather.js');
  const towerSeed = 7;
  const seed = seedFor(towerSeed, FLOOR);
  // 找一段夏天沒有節日、排程本身就是雷雨、而且夠長的時段
  let spell = null;
  for (let day = Date.UTC(2027, 6, 1); !spell && day < Date.UTC(2027, 8, 30); day += 24 * HOUR) {
    spell = weatherSpells(day, day + 24 * HOUR, undefined, seed).find((s) => s.kind === 'storm' && s.endMs - s.startMs > 20 * MIN
      && s.startMs > day && composeSnapshot(s.startMs + MIN, FLOOR, { towerSeed, config: {}, overrides: [] }).weather.source === 'schedule'
      && composeSnapshot(s.startMs + MIN, FLOOR, { towerSeed, config: {}, overrides: [] }).holidays.length === 0
      && composeSnapshot(s.endMs - MIN, FLOOR, { towerSeed, config: {}, overrides: [] }).holidays.length === 0) ?? null;
  }
  assert.ok(spell, '找不到適合的雷雨時段');
  const expected = lightningBetween(spell.startMs, spell.endMs, undefined, seed).map((f) => f.ms);
  assert.ok(expected.length > 20, `這一段只有 ${expected.length} 道閃電`);
  const env = await makeEnv({ towerSeed });
  env.t = spell.startMs - 30 * SEC;
  const almanac = env.mount({}, FLOOR);
  const got = [];
  almanac.on('weather.lightning', (e) => got.push(e.ms));
  runUntil(env, spell.endMs + 5 * SEC);
  assert.deepEqual(got.filter((ms) => ms < spell.endMs), expected);
});

// ─── 各層的天氣清單（真的資料檔、真的合成）──────────────────────────────────────

test('第 80 層：照資料檔的清單抽，快照的 source 是 cycle，shown 是清單裡的名稱，kind 和 intensity 是 null', async () => {
  const { FLOOR_WEATHER } = await import('../../almanac/floor-weather.js');
  const { cycleWeatherAt, floorSeedOf } = await import('../../almanac/cycle.js');
  const env = await makeEnv({ towerSeed: 1, floorWeather: FLOOR_WEATHER });
  env.t = Date.UTC(2027, 0, 10, 3, 0, 0);
  const almanac = env.mount({ holidays: false }, 80);
  const names = FLOOR_WEATHER[80].map((e) => e.state);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    env.t += 37 * 60 * 1000;
    const w = almanac.now().weather;
    const direct = cycleWeatherAt(env.t, FLOOR_WEATHER[80], floorSeedOf(1, 80));
    assert.deepEqual({ kind: w.kind, shown: w.shown, intensity: w.intensity, fadeS: w.fadeS, visibilityM: w.visibilityM, source: w.source, untilMs: w.untilMs },
      { kind: null, shown: direct.state, intensity: null, fadeS: 90, visibilityM: null, source: 'cycle', untilMs: direct.endMs });
    assert.ok(names.includes(w.shown));
    seen.add(w.shown);
  }
  assert.ok(seen.size >= 3, `抽到 ${seen.size} 種`);
});

test('沒有清單的樓層（第 14 層）：照季節排程，和以前一樣', async () => {
  const { FLOOR_WEATHER } = await import('../../almanac/floor-weather.js');
  assert.equal(Object.hasOwn(FLOOR_WEATHER, 14), false, '第 14 層本來就沒有清單');
  const withData = await makeEnv({ floorWeather: FLOOR_WEATHER });
  const without = await makeEnv({ floorWeather: {} });
  for (const t of [T0, T0 + 5 * HOUR, Date.UTC(2027, 0, 10, 3), Date.UTC(2026, 11, 24, 3)]) {
    withData.t = t;
    without.t = t;
    assert.deepEqual(withData.mount({}, 14).now(), without.mount({}, 14).now(), String(t));
  }
});

test('kind 是 null 的項目：訂閱者收到快照，沒有閃電；劇情的雷雨覆寫照樣有閃電，交還之後回到清單', async () => {
  const { FLOOR_WEATHER } = await import('../../almanac/floor-weather.js');
  const env = await makeEnv({ towerSeed: 1, floorWeather: FLOOR_WEATHER });
  env.t = Date.UTC(2027, 0, 10, 3, 0, 0);
  const almanac = env.mount({ holidays: false }, 80);
  const snaps = [];
  const flashes = [];
  almanac.subscribe((s) => snaps.push(s));
  almanac.on('weather.lightning', (e) => flashes.push(e.ms));
  runUntil(env, env.t + 3 * HOUR);
  assert.ok(snaps.length >= 1 && snaps.every((s) => s.weather.kind === null && s.weather.source === 'cycle'));
  assert.deepEqual(flashes, [], 'kind 是 null 不是雷雨，沒有閃電');
  const off = almanac.override({ kind: 'storm', intensity: 1 });
  runUntil(env, env.t + 20 * 60 * 1000);
  assert.ok(flashes.length > 30, `覆寫的雷雨有 ${flashes.length} 道閃電`);
  assert.equal(almanac.now().weather.source, 'story');
  off();
  assert.equal(almanac.now().weather.source, 'cycle');
});

test("這一層明寫 mode: 'tower'：有清單也照季節排程", async () => {
  const { FLOOR_WEATHER } = await import('../../almanac/floor-weather.js');
  const env = await makeEnv({ floorWeather: FLOOR_WEATHER });
  const plain = await makeEnv({ floorWeather: {} });
  env.t = T0;
  plain.t = T0;
  assert.deepEqual(env.mount({ mode: 'tower' }, 80).now(), plain.mount({}, 80).now());
});

test('照清單抽、清單裡有 kind 是 storm 的項目：那一段有閃電，其他段（kind 是 clear 和 null）沒有', async () => {
  const list = [{ state: 'dry_spell', weight: 50, kind: 'clear' }, { state: 'rolling_thunder', weight: 30, kind: 'storm' }, { state: 'haze', weight: 20, kind: null }];
  const env = await makeEnv({ towerSeed: 1, floorWeather: { 22: list } });
  env.t = Date.UTC(2027, 0, 10, 3, 0, 0);
  const almanac = env.mount({ holidays: false }, 22);
  const flashes = [];
  almanac.on('weather.lightning', (e) => flashes.push(e.ms));
  runUntil(env, env.t + 12 * HOUR);
  assert.ok(flashes.length > 100, `十二小時有 ${flashes.length} 道閃電`);
  const { composeSnapshot: compose } = await import('../../almanac/compose.js');
  for (const ms of flashes) {
    const w = compose(ms, 22, { towerSeed: 1, config: { holidays: false }, overrides: [], cycle: list }).weather;
    assert.equal(w.kind, 'storm', `${ms} 發了閃電，那一刻是 ${w.shown}`);
  }
});
