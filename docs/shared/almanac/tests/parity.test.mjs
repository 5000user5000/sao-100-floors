// 跨環境一致性檢查（Node 這一邊）。同一批固定的題目算出來的指紋，要和事先存好的期望值相同，
// 換時區也不能變。瀏覽器那一邊用 browser-check.html 跑同一批題目、比對同一份期望值。
//
// 重新產生期望值（只有題目或計算有「有意的」改變時才做）：
//   WRITE_PARITY_EXPECTED=1 node --test docs/shared/almanac/tests/parity.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

import * as weather from '../weather.js';
import * as calendar from '../calendar.js';
import * as lunar from '../lunar-table.js';

const CASES_URL = new URL('./parity-cases.mjs', import.meta.url);
const EXPECTED_URL = new URL('./parity-expected.json', import.meta.url);
const load = () => import('./parity-cases.mjs');

const GROUPS = ['season-climate', 'spells', 'weather-at', 'lightning', 'holidays', 'lunar'];

if (process.env.WRITE_PARITY_EXPECTED === '1') {
  const { runCases } = await load();
  const r = runCases();
  const expected = {
    note: '用 Node 跑 runCases() 算出來的指紋；換計算或題目時用 WRITE_PARITY_EXPECTED=1 重新產生',
    node: process.version,
    digest: r.digest,
    groups: Object.fromEntries(r.groups.map((g) => [g.name, { digest: g.digest, count: g.count }])),
  };
  writeFileSync(EXPECTED_URL, JSON.stringify(expected, null, 2) + '\n', 'utf8');
}

const readExpected = () => JSON.parse(readFileSync(EXPECTED_URL, 'utf8'));

test('每組的指紋和總指紋都和期望值相同', async () => {
  const { runCases } = await load();
  const exp = readExpected();
  const r = runCases();
  assert.deepEqual(r.groups.map((g) => g.name), GROUPS);
  assert.deepEqual(Object.keys(exp.groups), GROUPS);
  for (const g of r.groups) {
    assert.match(g.digest, /^[0-9a-f]{8}$/);
    assert.equal(g.digest, exp.groups[g.name].digest, `${g.name} 指紋不符\n${g.sample}`);
    assert.equal(g.count, exp.groups[g.name].count, `${g.name} 題數不符`);
    assert.ok(g.count > 0);
    assert.equal(typeof g.sample, 'string');
    assert.ok(g.sample.length > 0 && g.sample.length <= 200);
  }
  assert.equal(r.digest, exp.digest);
});

test('四種 TZ 算出來的指紋相同', () => {
  const script = `
    const { runCases } = await import(process.argv[1]);
    const r = runCases();
    process.stdout.write(JSON.stringify({ digest: r.digest, groups: r.groups }));
  `;
  const href = pathToFileURL(fileURLToPath(CASES_URL)).href;
  const run = (tz) => execFileSync(process.execPath, ['--input-type=module', '-e', script, href],
    { env: { ...process.env, TZ: tz }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const zones = ['UTC', 'Asia/Hong_Kong', 'Asia/Tokyo', 'America/Los_Angeles'];
  const outs = zones.map(run);
  const exp = readExpected();
  assert.equal(JSON.parse(outs[0]).digest, exp.digest);
  for (let i = 1; i < zones.length; i++) assert.equal(outs[i], outs[0], `${zones[i]} 和 ${zones[0]} 不同`);
});

test('runCases() 連跑兩次結果相同', async () => {
  const { runCases } = await load();
  assert.deepEqual(runCases(), runCases());
});

test('故意改掉一個計算的結果，對應那一組的指紋會變，其他組不變', async () => {
  const { runCases } = await load();
  const base = runCases();
  const byName = (r) => Object.fromEntries(r.groups.map((g) => [g.name, g.digest]));
  const baseDigests = byName(base);

  // 每個被替換的函式會影響哪幾組。climateAt 也是天氣類題目預設的氣候，所以牽動的組比較多
  const cases = {
    seasonAt: [['season-climate'], (f) => (...a) => f(...a) + 'x'],
    climateAt: [['season-climate', 'spells', 'weather-at', 'lightning'], (f) => (...a) => ({ ...f(...a), wetShare: 0.5 })],
    weatherSpells: [['spells'], (f) => (...a) => f(...a).slice(1)],
    weatherAt: [['weather-at'], (f) => (...a) => ({ ...f(...a), intensity: 0.123 })],
    lightningBetween: [['lightning'], (f) => (...a) => f(...a).map((x) => ({ ...x, ms: x.ms + 1000 }))],
    holidaysBetween: [['holidays'], (f) => (...a) => f(...a).map((x) => ({ ...x, startMs: x.startMs + 1 }))],
    lunarDateOf: [['lunar'], (f) => (...a) => { const r = f(...a); return r && { ...r, day: r.day + 1 }; }],
  };
  const real = { ...weather, ...calendar, ...lunar };
  for (const [fn, [affected, wrap]] of Object.entries(cases)) {
    const changed = byName(runCases({ [fn]: wrap(real[fn]) }));
    for (const name of GROUPS) {
      if (affected.includes(name)) assert.notEqual(changed[name], baseDigests[name], `${fn} 改了，${name} 的指紋卻沒變`);
      else assert.equal(changed[name], baseDigests[name], `${fn} 改了，${name} 的指紋不該跟著變`);
    }
  }
});

test('指紋函式：相同輸入相同結果，差一個字就不同', async () => {
  const { fnv1a32 } = await load();
  assert.equal(fnv1a32(''), '811c9dc5');
  assert.equal(fnv1a32('a'), 'e40c292c');
  assert.equal(fnv1a32('foobar'), 'bf9cf968');
  assert.notEqual(fnv1a32('abc'), fnv1a32('abd'));
  // 中文（超出 ASCII）也要算得出來，而且穩定
  assert.equal(fnv1a32('節日'), fnv1a32('節日'));
  assert.notEqual(fnv1a32('節日'), fnv1a32('節曰'));
});
