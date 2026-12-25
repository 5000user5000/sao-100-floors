// 照樓層的天氣清單抽天氣：整數雜湊、30 分鐘一格、照清單順序累加權重、連續同一種算一段、
// 選用的季節倍數、愚人節的等機率抽。只用 Node 內建測試。
// 執行：node --test docs/shared/almanac/tests/cycle.test.mjs
//
// 對照答案寫在 CYCLE.md 的程式碼區塊裡（json 區塊），這裡直接讀出來比對，不抄第二份。
// 另外用 BigInt 的一般算術（沒有位元運算子、沒有 Math.imul）照文件的文字重寫一份，
// 隨機抽很多組輸入兩邊比對：驗證文件寫的步驟真的等於程式做的。

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hash01 } from '../../sky/sky-core.js';

const load = () => import('../cycle.js');
const block = (name) => {
  // 這份文件在 Windows 上可能被結帳成 CRLF，先換回 LF 再找區塊
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const m = new RegExp('```json ' + name + '\\n([\\s\\S]*?)\\n```').exec(doc);
  assert.ok(m, `CYCLE.md 找不到 json ${name} 區塊`);
  return JSON.parse(m[1]);
};

const SLOT_MS = 1_800_000;
const DAY = 86_400_000;
const LAUNCH_DAY = 1667660400000; // 2022-11-06 塔內 0 時（UTC+9）

// 清單在文件裡寫成 [名稱, 權重, kind]，轉成程式吃的樣子
const asList = (rows) => rows.map(([state, weight, kind]) => ({ state, weight, kind }));

// ─── 用 BigInt 的一般算術照文件重寫的對照 ─────────────────────────────────────

const MODULUS = 2n ** 32n;
const mod32 = (x) => ((x % MODULUS) + MODULUS) % MODULUS; // 數學上的取餘數，負數加 2^32
const mul32 = (x, y) => (x * y) % MODULUS;
const shr = (x, k) => x / 2n ** BigInt(k);
// 互斥或：逐位元用除法和取餘數算，不用位元運算子
function xor32(x, y) {
  let out = 0n;
  let bit = 1n;
  for (let i = 0; i < 32; i++) {
    if ((x / bit) % 2n !== (y / bit) % 2n) out += bit;
    bit *= 2n;
  }
  return out;
}
function refHash(a, b) {
  let h = xor32(mul32(xor32(mod32(BigInt(a)), 0x9e3779b9n), 0x85ebca6bn), mul32(mod32(mod32(BigInt(b)) + 0x632be5abn), 0xc2b2ae35n));
  h = mul32(xor32(h, shr(h, 16)), 0x7feb352dn);
  h = mul32(xor32(h, shr(h, 15)), 0x846ca68bn);
  return xor32(h, shr(h, 16));
}
const floorDiv = (x, d) => { let q = x / d; if (x % d !== 0n && (x < 0n) !== (d < 0n)) q -= 1n; return q; };
const refSlot = (ms) => floorDiv(BigInt(ms) - BigInt(LAUNCH_DAY), BigInt(SLOT_MS));

// 季節倍數（先乘 2 的整數版）：×1 → 2，×1.5 → 3，×0.5 → 1
const HALVES = { plum: { rain: 3, storm: 3 }, summer: { storm: 3 }, winter: { snow: 3, storm: 1 } };
const halves = (season, kind) => BigInt((kind !== null && HALVES[season]?.[kind]) || 2);
function refWeights(list, season) {
  if (!season) return list.map((e) => BigInt(e.weight));
  const p = BigInt(season.percent);
  return list.map((e) => BigInt(e.weight) * (halves(season.from, e.kind) * (100n - p) + halves(season.to, e.kind) * p));
}
function refPick(list, seed, slot, season) {
  const weights = refWeights(list, season);
  const total = weights.reduce((s, w) => s + w, 0n);
  const r = refHash(seed, slot) % total;
  let acc = 0n;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (acc > r) return { index: i, r, total };
  }
  throw new Error('不該走到這裡');
}

// 固定的偽隨機（測試用，不用 Math.random）
function prng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const KINDS = ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog', null];
const SEASONS = ['spring', 'plum', 'summer', 'autumn', 'winter'];

// ─── 雜湊、種子、格子 ─────────────────────────────────────────────────────────

test('hashU32：和 Math.floor(hash01(a, b) × 4294967296) 完全相同（1000 組，含負數和很大的數）', async () => {
  const { hashU32 } = await load();
  const rand = prng(11);
  for (let i = 0; i < 1000; i++) {
    const a = Math.floor(rand() * 4294967296) - (i % 3 === 0 ? 2147483648 : 0);
    const b = Math.floor(rand() * 4294967296) - (i % 2 === 0 ? 2147483648 : 0);
    assert.equal(hashU32(a, b), Math.floor(hash01(a, b) * 4294967296), `${a}, ${b}`);
  }
  assert.equal(hashU32(0, 0), Math.floor(hash01(0, 0) * 4294967296));
  assert.equal(hashU32(-1, -1), Math.floor(hash01(-1, -1) * 4294967296));
});

test('hashU32：回傳 0 到 4294967295 的整數', async () => {
  const { hashU32 } = await load();
  const rand = prng(12);
  for (let i = 0; i < 500; i++) {
    const h = hashU32(Math.floor(rand() * 1e9), Math.floor(rand() * 1e6) - 5e5);
    assert.ok(Number.isInteger(h) && h >= 0 && h <= 4294967295, String(h));
  }
});

test('樓層的種子：和現有的 seedFor 相同', async () => {
  const { floorSeedOf } = await load();
  const { seedFor } = await import('../weather.js');
  for (const towerSeed of [1, 7, 20221106, 0, -3]) {
    for (const floor of [1, 2, 22, 80, 100]) assert.equal(floorSeedOf(towerSeed, floor), seedFor(towerSeed, floor), `${towerSeed}, ${floor}`);
  }
});

test('開服日塔內 0 時的常數：weather.js 匯出，和文件寫的一樣', async () => {
  const { LAUNCH_DAY_MS } = await import('../weather.js');
  const constants = block('cycle-constants');
  assert.equal(LAUNCH_DAY_MS, LAUNCH_DAY);
  assert.equal(constants.launchDayMs, LAUNCH_DAY);
  assert.equal(constants.slotMs, SLOT_MS);
  const c = await load();
  assert.equal(c.SLOT_MS, constants.slotMs);
  assert.equal(c.MAX_RUN_SLOTS, constants.maxRunSlots);
  assert.equal(c.SHUFFLE_SALT, constants.shuffleSalt);
  assert.equal(c.SHUFFLE_SLOT_MS, constants.shuffleSlotMs);
});

test('格子編號：開服日 0 時是 0，每 30 分鐘加 1，開服日之前是負的，邊界前一毫秒屬於前一格', async () => {
  const { slotOf, slotStartMs } = await load();
  assert.equal(slotOf(LAUNCH_DAY), 0);
  assert.equal(slotOf(LAUNCH_DAY + SLOT_MS - 1), 0);
  assert.equal(slotOf(LAUNCH_DAY + SLOT_MS), 1);
  assert.equal(slotOf(LAUNCH_DAY - 1), -1);
  assert.equal(slotOf(LAUNCH_DAY - SLOT_MS), -1);
  assert.equal(slotOf(LAUNCH_DAY - SLOT_MS - 1), -2);
  assert.equal(slotOf(0), Number(refSlot(0)));
  assert.equal(slotStartMs(0), LAUNCH_DAY);
  assert.equal(slotStartMs(-1), LAUNCH_DAY - SLOT_MS);
  const rand = prng(13);
  for (let i = 0; i < 500; i++) {
    const ms = Math.floor(rand() * 4e12) - 1e12;
    assert.equal(slotOf(ms), Number(refSlot(ms)), String(ms));
    assert.ok(slotStartMs(slotOf(ms)) <= ms && ms < slotStartMs(slotOf(ms) + 1));
  }
});

// ─── 文件裡的對照答案 ─────────────────────────────────────────────────────────

test('文件裡至少 12 組對照答案，涵蓋開服日之前、格子邊界、一項的清單、權重總和不是 100、名稱重複、季節倍數、愚人節', () => {
  const cases = block('cycle-cases');
  const shuffles = block('cycle-shuffle-cases');
  assert.ok(cases.length + shuffles.length >= 12, `只有 ${cases.length + shuffles.length} 組`);
  const text = JSON.stringify([...cases, ...shuffles]);
  assert.ok(cases.some((c) => c.expect.slot < 0), '要有開服日之前（格子編號是負的）');
  assert.ok(cases.some((c) => c.ms === LAUNCH_DAY - 1) || cases.some((c) => (c.ms - LAUNCH_DAY) % SLOT_MS === SLOT_MS - 1), '要有格子邊界的前一毫秒');
  assert.ok(cases.some((c) => (c.ms - LAUNCH_DAY) % SLOT_MS === 0), '要有格子邊界的當下');
  const lists = block('cycle-lists');
  assert.ok(Object.values(lists).some((l) => l.length === 1), '要有只有一項的清單');
  assert.ok(Object.values(lists).some((l) => l.reduce((s, r) => s + r[1], 0) !== 100), '要有權重總和不是 100 的清單');
  assert.ok(Object.values(lists).some((l) => new Set(l.map((r) => r[0])).size < l.length), '要有名稱重複的清單');
  assert.ok(cases.some((c) => c.season), '要有開季節倍數的一組');
  assert.ok(shuffles.length >= 1 && text.includes('shuffle'), '要有愚人節的一組');
});

test('文件裡的每一組對照答案：程式算出一樣的種子、格子、雜湊、權重總和、r、索引、名稱和這一段的起訖', async () => {
  const c = await load();
  const lists = block('cycle-lists');
  for (const k of block('cycle-cases')) {
    const list = asList(lists[k.list]);
    const seed = c.floorSeedOf(k.towerSeed, k.floor);
    const slot = c.slotOf(k.ms);
    const season = k.season ?? null;
    const { total } = c.effectiveWeights(list, season);
    const hash = c.hashU32(seed, slot);
    const got = c.cycleWeatherAt(k.ms, list, seed, season ? { season } : undefined);
    const mine = {
      floorSeed: seed, slot, hash, total, r: hash % total, index: got.index, state: got.state, startMs: got.startMs, endMs: got.endMs,
    };
    assert.deepEqual(mine, k.expect, `${k.id}：${k.what}`);
    assert.equal(got.untilMs, got.endMs, k.id);
    assert.equal(got.slot, slot, k.id);
    assert.equal(got.kind, list[got.index].kind, k.id);
    assert.equal(c.pickIndex(list, seed, slot, season), k.expect.index, k.id);
  }
});

test('文件裡愚人節的每一組對照答案', async () => {
  const c = await load();
  const lists = block('cycle-lists');
  for (const k of block('cycle-shuffle-cases')) {
    const list = asList(lists[k.list]);
    const seed = c.floorSeedOf(k.towerSeed, k.floor);
    const shuffleSlot = c.shuffleSlotOf(k.ms, k.slotMs);
    const hash = c.hashU32((seed ^ c.SHUFFLE_SALT) >>> 0, shuffleSlot);
    const index = c.shuffleIndex(list, seed, shuffleSlot);
    assert.deepEqual({ floorSeed: seed, shuffleSlot, hash, index, state: list[index].state }, k.expect, `${k.id}：${k.what}`);
  }
});

test('文件的步驟用 BigInt 重寫一份：隨機 2000 組輸入，種子、格子、雜湊、r、索引都和程式相同', async () => {
  const c = await load();
  const rand = prng(21);
  for (let i = 0; i < 2000; i++) {
    const towerSeed = Math.floor(rand() * 4294967296) - 2147483648;
    const floor = 1 + Math.floor(rand() * 100);
    const ms = Math.floor(rand() * 6e12) - 2e12; // 1970 年以前到 2160 年左右，含開服日之前
    const n = 1 + Math.floor(rand() * 8);
    const list = Array.from({ length: n }, (_, j) => ({ state: `s${j}`, weight: 1 + Math.floor(rand() * (i % 5 === 0 ? 1000000 : 100)), kind: KINDS[Math.floor(rand() * KINDS.length)] }));
    const useSeason = i % 3 === 0;
    const season = useSeason ? { from: SEASONS[Math.floor(rand() * 5)], to: SEASONS[Math.floor(rand() * 5)], percent: Math.floor(rand() * 101) } : null;
    const seed = c.floorSeedOf(towerSeed, floor);
    assert.equal(BigInt(seed), refHash(towerSeed, floor), `種子 ${towerSeed}, ${floor}`);
    const slot = c.slotOf(ms);
    assert.equal(BigInt(slot), refSlot(ms), `格子 ${ms}`);
    const ref = refPick(list, seed, slot, season);
    assert.equal(BigInt(c.hashU32(seed, slot)), refHash(seed, slot), `雜湊 ${seed}, ${slot}`);
    const got = c.cycleWeatherAt(ms, list, seed, season ? { season } : undefined);
    assert.equal(got.index, ref.index, `索引 ${JSON.stringify({ towerSeed, floor, ms, season })}`);
    assert.equal(BigInt(c.effectiveWeights(list, season).total), ref.total, '權重總和');
    assert.equal(BigInt(c.hashU32(seed, slot) % c.effectiveWeights(list, season).total), ref.r, 'r');
  }
});

test('愚人節的抽法用 BigInt 重寫：隨機 1000 組，索引相同', async () => {
  const c = await load();
  const rand = prng(22);
  for (let i = 0; i < 1000; i++) {
    const seed = Math.floor(rand() * 4294967296);
    const shuffleSlot = Math.floor(rand() * 2e6) - 1e6;
    const n = 1 + Math.floor(rand() * 12);
    const list = Array.from({ length: n }, (_, j) => ({ state: `s${j}`, weight: 1 + Math.floor(rand() * 50), kind: null }));
    const refIndex = refHash(xor32(BigInt(seed), BigInt(c.SHUFFLE_SALT)), shuffleSlot) % BigInt(n);
    assert.equal(BigInt(c.shuffleIndex(list, seed, shuffleSlot)), refIndex, `${seed}, ${shuffleSlot}, ${n}`);
  }
});

// ─── 抽 ─────────────────────────────────────────────────────────────────────

test('抽：照清單的順序累加權重，第一個累加值大於 r 的就是答案', async () => {
  const c = await load();
  const list = asList([['a', 1, null], ['b', 2, null], ['c', 3, null]]);
  // 找 r = 0、1、2、3、4、5 各是哪一個（用穿過函式找合適的格子）
  const byR = new Map();
  for (let slot = 0; slot < 5000 && byR.size < 6; slot++) {
    const r = c.hashU32(777, slot) % 6;
    if (!byR.has(r)) byR.set(r, c.pickIndex(list, 777, slot));
  }
  assert.deepEqual([...byR.entries()].sort((x, y) => x[0] - y[0]), [[0, 0], [1, 1], [2, 1], [3, 2], [4, 2], [5, 2]]);
});

test('只有一項的清單：永遠是那一項；權重總和不是 100 也照比例；名稱重複各算一筆', async () => {
  const c = await load();
  const one = asList([['only', 5, null]]);
  for (let slot = -50; slot < 50; slot++) assert.equal(c.pickIndex(one, 3, slot), 0);
  const dup = asList([['x', 10, null], ['x', 10, null]]);
  const seen = new Set();
  for (let slot = 0; slot < 200; slot++) seen.add(c.pickIndex(dup, 3, slot));
  assert.deepEqual([...seen].sort(), [0, 1], '兩筆同名的各算各的');
  const w = c.cycleWeatherAt(LAUNCH_DAY, dup, 3);
  assert.equal(w.state, 'x');
});

test('長期比例：20 萬格，各項出現的比例和權重的差不超過 0.5 個百分點', async () => {
  // 門檻怎麼定：比例 p 的標準差是 √(p(1−p)/N)，N = 200000 最大約 0.11 個百分點；
  // 0.5 個百分點是 4.5 個標準差以上，用固定的種子，結果每次都一樣，不會偶爾失敗
  const c = await load();
  const rows = [['clear_sky', 72, 'clear'], ['clouds', 20, null], ['rain', 8, 'rain']];
  const list = asList(rows);
  const count = [0, 0, 0];
  for (let slot = -100000; slot < 100000; slot++) count[c.pickIndex(list, 12345, slot)] += 1;
  rows.forEach(([, weight], i) => {
    const share = count[i] / 200000;
    assert.ok(Math.abs(share - weight / 100) < 0.005, `${rows[i][0]}：${(share * 100).toFixed(3)}% 對 ${weight}%`);
  });
});

test('取餘數造成的偏差：總和 100 時，最多和最少的索引相差 2.3e-8（相對）', () => {
  // 2^32 除以 100 餘 96：96 個餘數各多出現一次。不用程式，直接算
  const total = 100;
  const q = Math.floor(4294967296 / total);
  const extra = 4294967296 % total;
  assert.equal(extra, 96);
  const relative = 1 / q;
  assert.ok(relative < 2.4e-8 && relative > 2.3e-8, String(relative));
});

// ─── 那一刻的天氣和一段時間的段落 ─────────────────────────────────────────────

test('同一格從不同時刻問，結果完全相同', async () => {
  const c = await load();
  const list = asList([['a', 50, 'clear'], ['b', 30, 'rain'], ['c', 20, null]]);
  const seed = c.floorSeedOf(1, 80);
  const base = LAUNCH_DAY + 1000 * SLOT_MS;
  const first = c.cycleWeatherAt(base, list, seed);
  for (const offset of [1, 999, 60000, 600000, SLOT_MS - 1]) assert.deepEqual(c.cycleWeatherAt(base + offset, list, seed), first, String(offset));
});

test('連續抽到同一個索引算同一段：起點是這一段第一格的開始，結束是最後一格的結束', async () => {
  const c = await load();
  const list = asList([['a', 90, null], ['b', 10, null]]);
  const seed = c.floorSeedOf(1, 5);
  let checked = 0;
  for (let slot = 2000; slot < 2400; slot++) {
    const w = c.cycleWeatherAt(c.slotStartMs(slot) + 5, list, seed);
    assert.equal(w.startMs % SLOT_MS, c.slotStartMs(0) % SLOT_MS, '起點在格子邊界上');
    assert.equal((w.endMs - w.startMs) % SLOT_MS, 0);
    const first = c.slotOf(w.startMs);
    const last = c.slotOf(w.endMs - 1);
    for (let s = first; s <= last; s++) assert.equal(c.pickIndex(list, seed, s), w.index, `格子 ${s} 在這一段裡`);
    if (w.startMs - SLOT_MS >= c.slotStartMs(slot - 40)) assert.notEqual(c.pickIndex(list, seed, first - 1), w.index, '前一格不一樣');
    if (w.endMs + SLOT_MS <= c.slotStartMs(slot + 40)) assert.notEqual(c.pickIndex(list, seed, last + 1), w.index, '後一格不一樣');
    checked += 1;
  }
  assert.equal(checked, 400);
});

test('一直抽到同一個索引：最多往前往後各看 48 格，超過就以 48 格為界', async () => {
  const c = await load();
  const list = asList([['only', 1, 'clear']]);
  const slot = 123456;
  const w = c.cycleWeatherAt(c.slotStartMs(slot) + 1, list, 9);
  assert.equal(c.slotOf(w.startMs), slot - 48);
  assert.equal(c.slotOf(w.endMs - 1), slot + 48);
  assert.equal(w.endMs - w.startMs, 97 * SLOT_MS);
  assert.equal(w.untilMs, w.endMs);
});

test('一段時間的段落：照時間排好、頭尾相接、頭尾不裁剪，每段帶 state、kind、index', async () => {
  const c = await load();
  const list = asList([['a', 40, 'clear'], ['b', 30, 'rain'], ['c', 20, null], ['d', 10, 'storm']]);
  const seed = c.floorSeedOf(1, 80);
  const from = LAUNCH_DAY + 5000 * SLOT_MS + 123;
  const to = from + 10 * DAY;
  const spells = c.cycleSpells(from, to, list, seed);
  assert.ok(spells.length > 20);
  assert.ok(spells[0].startMs <= from && spells[0].endMs > from, '第一段包住起點，不裁剪');
  assert.ok(spells.at(-1).endMs >= to && spells.at(-1).startMs < to, '最後一段包住終點，不裁剪');
  for (let i = 1; i < spells.length; i++) {
    assert.equal(spells[i].startMs, spells[i - 1].endMs, '頭尾相接');
    assert.notEqual(spells[i].index, spells[i - 1].index, '連續同一個索引已經併成一段');
  }
  for (const s of spells) {
    assert.deepEqual(Object.keys(s).sort(), ['endMs', 'index', 'kind', 'startMs', 'state']);
    assert.equal(s.state, list[s.index].state);
    assert.equal(s.kind, list[s.index].kind);
    const w = c.cycleWeatherAt(s.startMs + 1, list, seed);
    assert.deepEqual({ startMs: w.startMs, endMs: w.endMs, index: w.index }, { startMs: s.startMs, endMs: s.endMs, index: s.index });
  }
  assert.deepEqual(c.cycleSpells(from, from, list, seed), []);
});

test('從不同的起點呼叫 cycleSpells，重疊的段落完全相同', async () => {
  const c = await load();
  const list = asList([['a', 40, 'clear'], ['b', 30, 'rain'], ['c', 20, null], ['d', 10, 'storm']]);
  const seed = c.floorSeedOf(3, 22);
  const base = LAUNCH_DAY - 3000 * SLOT_MS; // 含開服日之前
  const wide = c.cycleSpells(base, base + 20 * DAY, list, seed);
  for (const [a, b] of [[2 * DAY, 9 * DAY], [DAY + 777, 4 * DAY + 1234567], [7 * DAY, 18 * DAY]]) {
    const part = c.cycleSpells(base + a, base + b, list, seed);
    const inside = wide.filter((s) => s.endMs > base + a && s.startMs < base + b);
    // 頭尾兩段如果超過 48 格才會因為起點不同而不一樣；這份清單沒有那麼長的段落
    assert.deepEqual(part, inside, `${a}～${b}`);
  }
});

test('同一個樓層種子、換層再回來、問很多次：答案一樣，也不記上一次的結果', async () => {
  const c = await load();
  const list = asList([['a', 1, null], ['b', 1, null], ['c', 1, null]]);
  const answers = [];
  for (let i = 0; i < 3; i++) {
    c.cycleWeatherAt(LAUNCH_DAY + 999 * SLOT_MS, list, 5);
    c.cycleWeatherAt(LAUNCH_DAY + 5 * SLOT_MS, list, 6);
    answers.push(c.cycleWeatherAt(LAUNCH_DAY + 321 * SLOT_MS, list, 5));
  }
  assert.deepEqual(answers[1], answers[0]);
  assert.deepEqual(answers[2], answers[0]);
});

// ─── 季節倍數 ─────────────────────────────────────────────────────────────────

const SEASON_LIST = asList([['clear', 40, 'clear'], ['rain', 20, 'rain'], ['storm', 10, 'storm'], ['snow', 10, 'snow'], ['clouds', 20, null]]);

test('季節倍數：梅雨 rain 和 storm ×1.5，夏季 storm ×1.5，冬季 snow ×1.5、storm ×0.5，其他 ×1；沒有 kind 的永遠 ×1', async () => {
  const { effectiveWeights } = await load();
  const only = (season) => effectiveWeights(SEASON_LIST, { from: season, to: season, percent: 0 }).weights;
  // 先乘 2、再乘 100（換季混合用的分母）：×1 是 200，×1.5 是 300，×0.5 是 100，再乘原本的權重
  assert.deepEqual(only('spring'), [40, 20, 10, 10, 20].map((w) => w * 200));
  assert.deepEqual(only('autumn'), [40, 20, 10, 10, 20].map((w) => w * 200));
  assert.deepEqual(only('plum'), [40 * 200, 20 * 300, 10 * 300, 10 * 200, 20 * 200]);
  assert.deepEqual(only('summer'), [40 * 200, 20 * 200, 10 * 300, 10 * 200, 20 * 200]);
  assert.deepEqual(only('winter'), [40 * 200, 20 * 200, 10 * 100, 10 * 300, 20 * 200]);
});

test('季節倍數：換季的漸變用整數混合，0 到 100；兩邊一樣時和只有一季相同', async () => {
  const { effectiveWeights } = await load();
  const mix = (percent) => effectiveWeights(SEASON_LIST, { from: 'winter', to: 'spring', percent }).weights;
  // storm：冬 ×0.5（halves 1）到春 ×1（halves 2）；snow：冬 ×1.5（3）到春 ×1（2）
  assert.equal(mix(0)[2], 10 * 100);
  assert.equal(mix(100)[2], 10 * 200);
  assert.equal(mix(50)[2], 10 * (1 * 50 + 2 * 50));
  assert.equal(mix(50)[3], 10 * (3 * 50 + 2 * 50));
  assert.deepEqual(effectiveWeights(SEASON_LIST, { from: 'plum', to: 'plum', percent: 37 }).weights, effectiveWeights(SEASON_LIST, { from: 'plum', to: 'plum', percent: 0 }).weights);
  for (const percent of [0, 1, 33, 50, 99, 100]) assert.ok(mix(percent).every((w) => Number.isInteger(w) && w > 0), `${percent}% 全是正整數`);
});

test('季節倍數：沒給季節就完全照清單的權重，和沒有這個功能一樣', async () => {
  const c = await load();
  const seed = c.floorSeedOf(1, 80);
  assert.deepEqual(c.effectiveWeights(SEASON_LIST, null).weights, SEASON_LIST.map((e) => e.weight));
  for (let i = 0; i < 300; i++) {
    const ms = LAUNCH_DAY + i * 4 * SLOT_MS + 17;
    assert.deepEqual(c.cycleWeatherAt(ms, SEASON_LIST, seed), c.cycleWeatherAt(ms, SEASON_LIST, seed, {}));
    assert.deepEqual(c.cycleWeatherAt(ms, SEASON_LIST, seed), c.cycleWeatherAt(ms, SEASON_LIST, seed, { season: false }));
    assert.deepEqual(c.cycleWeatherAt(ms, SEASON_LIST, seed), c.cycleWeatherAt(ms, SEASON_LIST, seed, { season: undefined }));
  }
});

test('季節倍數：開了之後，清單裡沒有的天氣不會出現；沒有 kind 的項目比例只因為總和變了而變；沒有項目變成 0', async () => {
  const c = await load();
  const list = asList([['clear', 60, 'clear'], ['clouds', 40, null]]); // 沒有 rain、storm、snow
  const season = { from: 'plum', to: 'plum', percent: 0 };
  const count = { clear: 0, clouds: 0 };
  for (let slot = 0; slot < 100000; slot++) {
    const state = list[c.pickIndex(list, 99, slot, season)].state;
    assert.ok(state in count, `不該出現 ${state}`);
    count[state] += 1;
  }
  assert.ok(count.clear > 0 && count.clouds > 0);
  // 梅雨沒有對 clear、沒有 kind 的項目乘倍數，所以比例和原來的權重一樣
  assert.ok(Math.abs(count.clear / 100000 - 0.6) < 0.01);
  // 有 rain 的清單：梅雨時 rain 變多，沒有 kind 的項目變少一點（因為總和變大）
  const wet = asList([['clear', 50, 'clear'], ['rain', 20, 'rain'], ['clouds', 30, null]]);
  const n = { off: [0, 0, 0], on: [0, 0, 0] };
  for (let slot = 0; slot < 100000; slot++) {
    n.off[c.pickIndex(wet, 5, slot)] += 1;
    n.on[c.pickIndex(wet, 5, slot, season)] += 1;
  }
  assert.ok(n.on[1] > n.off[1] * 1.3, `rain ${n.off[1]} → ${n.on[1]}`);
  assert.ok(n.on[2] < n.off[2], `沒有 kind 的項目比例變小 ${n.off[2]} → ${n.on[2]}`);
  assert.ok(n.on[2] > 0);
});

test('季節倍數：給字串、給 { from, to, percent }、給函式、給 true（用現有的季節判斷）都可以', async () => {
  const c = await load();
  const seed = c.floorSeedOf(1, 80);
  const ms = Date.UTC(2027, 5, 20, 3); // 梅雨
  const viaString = c.cycleWeatherAt(ms, SEASON_LIST, seed, { season: 'plum' });
  const viaObject = c.cycleWeatherAt(ms, SEASON_LIST, seed, { season: { from: 'plum', to: 'plum', percent: 0 } });
  const viaFn = c.cycleWeatherAt(ms, SEASON_LIST, seed, { season: (dayMs) => { assert.equal(typeof dayMs, 'number'); return 'plum'; } });
  assert.deepEqual(viaString, viaObject);
  assert.deepEqual(viaString, viaFn);
  const mixAt = c.seasonMixAt(ms);
  assert.deepEqual(Object.keys(mixAt).sort(), ['from', 'percent', 'to']);
  assert.ok(Number.isInteger(mixAt.percent) && mixAt.percent >= 0 && mixAt.percent <= 100);
  assert.doesNotThrow(() => c.cycleWeatherAt(ms, SEASON_LIST, seed, { season: true }));
  // 現有的季節判斷：夏天、冬天的正中間不在漸變期，是單一一季
  assert.deepEqual(c.seasonMixAt(Date.UTC(2027, 6, 20, 3)), { from: 'summer', to: 'summer', percent: 0 });
  assert.deepEqual(c.seasonMixAt(Date.UTC(2027, 0, 10, 3)), { from: 'winter', to: 'winter', percent: 0 });
});

test('季節倍數：換季前後三天，混合比例是 0 到 100 的整數，從前一季走到後一季', async () => {
  const c = await load();
  // 2027 年春天換梅雨（6 月初）前後
  const percents = [];
  for (let d = -5; d <= 8; d++) percents.push(c.seasonMixAt(Date.UTC(2027, 5, 3 + d, 3)));
  assert.ok(percents.every((m) => Number.isInteger(m.percent) && m.percent >= 0 && m.percent <= 100));
  const during = percents.filter((m) => m.from !== m.to);
  assert.equal(during.length, 6, `漸變 ${during.length} 天`);
  assert.ok(during.every((m) => m.from === 'spring' && m.to === 'plum'));
  assert.deepEqual(during.map((m) => m.percent), [0, 17, 33, 50, 67, 83], '百分比一路往上走：floor((100 × n + 3) ÷ 6)，n 從 0 到 5');
});

// ─── 愚人節 ───────────────────────────────────────────────────────────────────

test('愚人節：不看權重，每一項出現的比例接近相等', async () => {
  const c = await load();
  const list = asList([['a', 97, null], ['b', 1, null], ['c', 1, null], ['d', 1, null]]);
  const count = [0, 0, 0, 0];
  for (let slot = 0; slot < 100000; slot++) count[c.shuffleIndex(list, 4242, slot)] += 1;
  for (const n of count) assert.ok(Math.abs(n / 100000 - 0.25) < 0.01, count.join('、'));
});

test('愚人節：只有一項永遠是那一項；格子長度 120 秒，同一格同一個答案', async () => {
  const c = await load();
  const one = asList([['only', 3, null]]);
  for (let slot = -20; slot < 20; slot++) assert.equal(c.shuffleIndex(one, 1, slot), 0);
  assert.equal(c.SHUFFLE_SLOT_MS, 120000);
  const ms = LAUNCH_DAY + 7777 * 120000;
  assert.equal(c.shuffleSlotOf(ms), 7777);
  assert.equal(c.shuffleSlotOf(ms + 119999), 7777);
  assert.equal(c.shuffleSlotOf(ms - 1), 7776);
  assert.equal(c.shuffleSlotOf(ms, 60000), 15554);
  assert.equal(c.shuffleSlotOf(LAUNCH_DAY - 1), -1);
});

// ─── 檢查輸入 ─────────────────────────────────────────────────────────────────

test('檢查清單：不是陣列、空的、項目不是物件、權重不是正整數、kind 不合、權重總和太大，都丟出說明清楚的錯誤', async () => {
  const c = await load();
  const bad = (list, pattern) => assert.throws(() => c.cycleWeatherAt(LAUNCH_DAY, list, 1), (e) => e instanceof TypeError && pattern.test(e.message), JSON.stringify(list));
  bad(undefined, /list.*陣列/);
  bad(null, /list.*陣列/);
  bad('abc', /list.*陣列/);
  bad({ length: 1 }, /list.*陣列/);
  bad([], /list.*不能是空的/);
  bad([5], /list\[0\].*物件/);
  bad([null], /list\[0\].*物件/);
  bad([{ state: 'a', weight: 0, kind: null }], /list\[0\]\.weight.*正整數.*收到 0/);
  bad([{ state: 'a', weight: -3, kind: null }], /weight.*正整數.*收到 -3/);
  bad([{ state: 'a', weight: 1.5, kind: null }], /weight.*正整數.*收到 1.5/);
  bad([{ state: 'a', weight: '3', kind: null }], /weight.*正整數.*收到 "3"/);
  bad([{ state: 'a', weight: NaN, kind: null }], /weight.*正整數.*收到 NaN/);
  bad([{ state: 'a', weight: Infinity, kind: null }], /weight.*正整數/);
  bad([{ state: 'a', weight: 1, kind: 'hail' }], /list\[0\]\.kind.*clear.*收到 "hail"/);
  bad([{ state: 'a', weight: 1, kind: undefined }], /kind/);
  bad([{ state: 'a', weight: 1 }], /kind/);
  bad([{ state: '', weight: 1, kind: null }], /state/);
  bad([{ state: 5, weight: 1, kind: null }], /state/);
  bad([{ state: 'a', weight: 4294967295, kind: null }, { state: 'b', weight: 1, kind: null }], /總和.*4294967295/);
  // 剛好是上限可以
  assert.doesNotThrow(() => c.cycleWeatherAt(LAUNCH_DAY, [{ state: 'a', weight: 4294967295, kind: null }], 1));
  // 名稱重複不算錯
  assert.doesNotThrow(() => c.cycleWeatherAt(LAUNCH_DAY, [{ state: 'a', weight: 1, kind: null }, { state: 'a', weight: 1, kind: 'rain' }], 1));
});

test('檢查其他輸入：時刻、種子、格子、季節、愚人節的清單；開了季節之後權重乘出來太大也要擋', async () => {
  const c = await load();
  const list = asList([['a', 1, null]]);
  assert.throws(() => c.cycleWeatherAt('x', list, 1), /ms.*有限的毫秒數.*收到 "x"/);
  assert.throws(() => c.cycleWeatherAt(NaN, list, 1), /ms/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1.5), /floorSeed.*整數/);
  assert.throws(() => c.cycleWeatherAt(0, list, -1), /floorSeed.*0 到 4294967295/);
  assert.throws(() => c.cycleWeatherAt(0, list, 4294967296), /floorSeed/);
  assert.throws(() => c.pickIndex(list, 1, 1.5), /slot.*整數/);
  assert.throws(() => c.cycleSpells(5, 1, list, 1), /不能比.*早/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1, { season: 'monsoon' }), /季節.*收到 "monsoon"/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1, { season: { from: 'plum', to: 'summer', percent: 101 } }), /percent/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1, { season: { from: 'plum', to: 'summer', percent: 1.5 } }), /percent/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1, { season: { from: 'plum', percent: 0 } }), /to/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1, { season: 5 }), /季節/);
  assert.throws(() => c.cycleWeatherAt(0, list, 1, { season: () => 'monsoon' }), /季節/);
  assert.throws(() => c.shuffleIndex([], 1, 0), /不能是空的/);
  assert.throws(() => c.shuffleIndex(list, 1, 0.5), /shuffleSlot.*整數/);
  assert.throws(() => c.shuffleSlotOf(0, 0), /slotMs/);
  assert.throws(() => c.floorSeedOf(1.5, 1), /towerSeed.*整數/);
  assert.throws(() => c.floorSeedOf(1, 'x'), /floor.*整數/);
  // 沒開季節時剛好是上限；開了季節乘出來超過 4294967295，要擋，不能悄悄算錯
  const big = [{ state: 'a', weight: 4294967295 / 2 | 0, kind: 'rain' }, { state: 'b', weight: 4294967295 - (4294967295 / 2 | 0), kind: null }];
  assert.doesNotThrow(() => c.cycleWeatherAt(0, big, 1));
  assert.throws(() => c.cycleWeatherAt(0, big, 1, { season: 'plum' }), /總和.*4294967295/);
});

test('所有函式都是純函式：不讀時鐘、不用亂數', async () => {
  const source = readFileSync(new URL('../cycle.js', import.meta.url), 'utf8');
  assert.ok(!/Math\.random|Date\.now|new Date\(|performance\.now|setTimeout/.test(source), '不能用亂數和時鐘');
  assert.ok(!/from '\.\.\/sky\//.test(source), '雜湊自己寫，不匯入天空的');
});

// ─── 補的幾項 ─────────────────────────────────────────────────────────────────

test('選季節時用整數除法算「這一格是第幾天」：負的格子也對（−1 到 −48 是前一天，−49 是再前一天）', async () => {
  const c = await load();
  const seen = new Map();
  const list = asList([['a', 1, 'rain'], ['b', 1, null]]);
  for (const slot of [-1, -2, -47, -48, -49, -96, -97, 0, 47, 48]) {
    c.pickIndex(list, 5, slot, (dayMs) => { seen.set(slot, dayMs); return 'plum'; });
  }
  const dayOf = (slot) => LAUNCH_DAY + Number(floorDiv(BigInt(slot), 48n)) * DAY;
  for (const [slot, dayMs] of seen) assert.equal(dayMs, dayOf(slot), `格子 ${slot}`);
  assert.equal(seen.get(-1), LAUNCH_DAY - DAY);
  assert.equal(seen.get(-48), LAUNCH_DAY - DAY);
  assert.equal(seen.get(-49), LAUNCH_DAY - 2 * DAY);
  assert.equal(seen.get(47), LAUNCH_DAY);
  assert.equal(seen.get(48), LAUNCH_DAY + DAY);
});

test('CYCLE.md 的季節日期表：2026 到 2040 年每一季的第一天，和程式算的季節一致（前一天是別的季節）', async () => {
  const { seasonAt } = await import('../weather.js');
  const table = block('cycle-season-starts');
  assert.deepEqual(Object.keys(table).map(Number), Array.from({ length: 15 }, (_, i) => 2026 + i));
  const order = ['spring', 'plum', 'summer', 'autumn', 'winter'];
  for (const [year, starts] of Object.entries(table)) {
    assert.equal(starts.length, 5, `${year} 年有五個開始的日期`);
    starts.forEach((date, i) => {
      const [y, m, d] = date.split('-').map(Number);
      const dayMs = Date.UTC(y, m - 1, d) - 9 * 3600000; // 塔內 0 時
      assert.equal(seasonAt(dayMs + 3600000), order[i], `${date} 是${order[i]}的第一天`);
      assert.notEqual(seasonAt(dayMs - 3600000), order[i], `${date} 的前一天不是${order[i]}`);
    });
  }
  // 逐日掃一遍：每一天的季節，等於「最後一個開始日期不晚於這一天」的那一季
  const flat = Object.values(table).flat().map((s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) - 9 * 3600000; });
  for (let day = Date.UTC(2026, 5, 1) - 9 * 3600000; day < Date.UTC(2040, 11, 1) - 9 * 3600000; day += DAY) {
    const idx = flat.filter((t) => t <= day).length - 1;
    assert.equal(seasonAt(day + 3600000), order[idx % 5], new Date(day + 9 * 3600000).toISOString().slice(0, 10));
  }
});

test('CYCLE.md：種類是六種或 null（沒有種類）', () => {
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8');
  assert.ok(/種類是[^\n]*`null`/.test(doc) || /`null`[^\n]*種類/.test(doc), '輸入的限制那一節要寫明「或 null」');
  assert.ok(doc.includes('一天用一個季節混合'));
});

test('整數範圍：回捲（取低 32 位元）只用在雜湊和位元運算；時間、格號、時間差用有號整數，不每一步都縮到 32 位元', () => {
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8');
  assert.ok(!doc.includes('每一步算完都要保持在這個範圍'), '§2 還說每一步都要縮到 32 位元');
  assert.ok(doc.includes('只用在雜湊和位元運算'), '沒寫回捲只用在雜湊和位元運算');
  assert.ok(doc.includes('有號整數'), '沒寫時間、格號用有號整數');
  assert.ok(!doc.includes('時間、格號、時間差、起訖用**有號整數**'), '§2 還有和「時間、格號和起訖用足夠寬的有號整數」重複的一句');
  assert.ok(doc.includes('時間、格號和起訖用足夠寬的有號整數。與本版 JavaScript 對照時，輸入毫秒和扣除開服時間後的差值都須是安全整數，絕對值不超過 2^53 − 1。'), '沒寫指定的毫秒範圍句子');
  assert.ok(!doc.includes('合法的毫秒範圍是 JS 能精確表示的整數'), '還留著舊的毫秒範圍句子');
  assert.ok(doc.includes('寬整數'), '沒寫權重總和要先用寬整數檢查上限');
  assert.ok(doc.includes('不能先回捲'), '沒寫不能先回捲');
});

test('種子：§1 照實寫，描述檔寫的 towerSeed 會被略過，種子由呼叫的人或建立服務的人給', () => {
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8');
  assert.ok(!doc.includes('樓層的設定可以改'), '§1 還說樓層設定可以改種子');
  assert.ok(doc.includes('towerSeed') && doc.includes('略過'), '沒寫描述檔的 towerSeed 會被略過');
});

test('季節倍數：§6 點出開季節倍數要把 §8 的季節混合當額外輸入，愚人節見 §9', () => {
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8');
  assert.ok(doc.includes('額外輸入'), '沒寫季節混合是額外輸入');
  assert.ok(doc.includes('§8') && doc.includes('§9'), '沒指到 §8 和 §9');
});

test('適用條件：CYCLE §9 寫明愚人節的等機率抽只給照清單抽的樓層，照季節排程的樓層在晴、雨、雷雨之間跳', () => {
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8');
  const nine = doc.slice(doc.indexOf('## 9. 愚人節'), doc.indexOf('## 10.'));
  assert.ok(nine.includes('只給照清單抽的樓層用'), '§9 沒有寫只給照清單抽的樓層');
  assert.ok(nine.includes('照季節排程的樓層') && nine.includes('晴、雨、雷雨'), '§9 沒有寫照季節排程的樓層怎麼跳');
});

test('愚人節：§9 寫明每一格獨立 2 分鐘，相鄰兩格抽到同一項也不併成一段（和 §7 的 30 分鐘格不同）', () => {
  const doc = readFileSync(new URL('../CYCLE.md', import.meta.url), 'utf8');
  const nine = doc.slice(doc.indexOf('## 9. 愚人節'), doc.indexOf('## 10.'));
  assert.ok(nine.includes('每一格獨立'), '§9 沒有寫每一格獨立');
  assert.ok(nine.includes('不併成一段'), '§9 沒有寫相鄰兩格抽到同一項也不併成一段');
  assert.ok(nine.includes('§7'), '§9 沒有和 §7 的 30 分鐘格對照');
});

// 用 BigInt 照文件的整數算法算格號：差值是精確的整數，往負無限大取整
const LAUNCH_BIG = 1667660400000n;
const slotBig = (ms) => {
  const d = BigInt(ms) - LAUNCH_BIG;
  let q = d / 1800000n;
  if (q * 1800000n > d) q -= 1n;
  return q;
};

test('毫秒範圍的邊界：差值剛好是 2^53 − 1 時，BigInt 的整數算法和 cycle.js 算出同一格（前後各一毫秒也一樣）', async () => {
  const c = await load();
  const edge = Number(LAUNCH_BIG - (2n ** 53n - 1n));
  for (const ms of [edge - 1, edge, edge + 1]) {
    assert.equal(Number.isSafeInteger(ms), true, `${ms} 本身要是安全整數`);
    assert.equal(BigInt(c.slotOf(ms)), slotBig(ms), `ms ${ms}`);
  }
});

test('記錄目前的行為：ms = -9007199251200001 超出文件承諾的範圍（差值不能精確表示），兩邊的格號不同', async () => {
  const c = await load();
  const ms = -9007199251200001;
  assert.equal(slotBig(ms), -5004926063n, 'BigInt 的整數算法');
  assert.equal(c.slotOf(ms), -5004926062, '目前 cycle.js 的結果（記錄，不是承諾）');
  assert.notEqual(BigInt(c.slotOf(ms)), slotBig(ms));
});
