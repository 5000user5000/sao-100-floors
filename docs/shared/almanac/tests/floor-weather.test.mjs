// 各層天氣清單的資料檔：形狀，以及「有沒有跟各層的 environment.yaml 脫節」。
// 脫節預設只提醒（層主改自己樓層的設定，不該被這個測試擋住）；
// 設環境變數 ALMANAC_STRICT_FLOOR_WEATHER=1 才會失敗。
// 執行：node --test docs/shared/almanac/tests/floor-weather.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const generator = path.join(repoRoot, 'docs', 'shared', 'almanac', 'tools', 'build_floor_weather.py');
const KINDS = ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog'];
const STRICT = process.env.ALMANAC_STRICT_FLOOR_WEATHER === '1';

const load = () => import('../floor-weather.js');

// ---- 資料檔的形狀 ----
test('資料檔：整個物件是凍結的，每一層是凍結的非空陣列，每一項也是凍結的', async () => {
  const { FLOOR_WEATHER } = await load();
  assert.ok(Object.isFrozen(FLOOR_WEATHER));
  const floors = Object.keys(FLOOR_WEATHER);
  assert.ok(floors.length > 0, '至少要有一層');
  for (const f of floors) {
    const list = FLOOR_WEATHER[f];
    assert.ok(Object.isFrozen(list), `第 ${f} 層的清單要凍結`);
    assert.ok(Array.isArray(list) && list.length > 0, `第 ${f} 層的清單要非空`);
    for (const item of list) assert.ok(Object.isFrozen(item), `第 ${f} 層的項目要凍結`);
  }
});

test('資料檔：樓層編號是正整數，而且照編號由小到大排', async () => {
  const { FLOOR_WEATHER } = await load();
  const ids = Object.keys(FLOOR_WEATHER);
  for (const id of ids) assert.match(id, /^[1-9]\d*$/, `不是樓層編號：${id}`);
  // 整數鍵本來就會被 JavaScript 照大小排；這裡確認沒有缺漏或重複
  assert.deepEqual(ids, [...ids].sort((a, b) => Number(a) - Number(b)));
  assert.equal(new Set(ids).size, ids.length);
});

test('資料檔：每一項有非空的 state、正整數的 weight、六種之一或 null 的 kind，沒有別的欄位', async () => {
  const { FLOOR_WEATHER } = await load();
  for (const [f, list] of Object.entries(FLOOR_WEATHER)) {
    for (const [i, item] of list.entries()) {
      const where = `第 ${f} 層第 ${i + 1} 項`;
      assert.deepEqual(Object.keys(item).sort(), ['kind', 'state', 'weight'], where);
      assert.equal(typeof item.state, 'string', where);
      assert.ok(item.state.trim().length > 0, `${where} 的 state 是空的`);
      assert.ok(Number.isSafeInteger(item.weight) && item.weight > 0, `${where} 的 weight 不是正整數：${item.weight}`);
      assert.ok(item.kind === null || KINDS.includes(item.kind), `${where} 的 kind 不認得：${item.kind}`);
    }
  }
});

test('資料檔：每一層權重加起來還在 JavaScript 能準確算的範圍裡', async () => {
  const { FLOOR_WEATHER } = await load();
  for (const [f, list] of Object.entries(FLOOR_WEATHER)) {
    const total = list.reduce((s, e) => s + e.weight, 0);
    assert.ok(Number.isSafeInteger(total), `第 ${f} 層權重總和太大：${total}`);
  }
});

test('資料檔：每一層權重加起來是 100（機率乘以 100，整層剛好是 1），名稱不重複', async () => {
  const { FLOOR_WEATHER } = await load();
  for (const [f, list] of Object.entries(FLOOR_WEATHER)) {
    const total = list.reduce((s, e) => s + e.weight, 0);
    assert.equal(total, 100, `第 ${f} 層權重總和是 ${total}，不是 100`);
    const names = list.map((e) => e.state);
    const dup = names.filter((n, i) => names.indexOf(n) !== i);
    assert.deepEqual(dup, [], `第 ${f} 層名稱重複：${dup.join('、')}`);
  }
});

// ---- 資料檔有沒有過期 ----
function findPython() {
  for (const cmd of ['python', 'python3', 'py']) {
    const r = spawnSync(cmd, ['-c', 'import yaml'], { encoding: 'utf8' });
    if (r.error) continue; // 找不到這個指令
    if (r.status === 0) return { cmd };
    return { cmd, noYaml: true };
  }
  return null;
}

test('資料檔和各層的 environment.yaml 對得上（預設只提醒，ALMANAC_STRICT_FLOOR_WEATHER=1 才失敗）', (t) => {
  if (!existsSync(generator)) assert.fail(`找不到產生器：${generator}`);
  const py = findPython();
  if (!py) return t.skip('這台電腦找不到 Python，略過資料檔過期檢查');
  if (py.noYaml) return t.skip('這台電腦的 Python 沒有 PyYAML，略過資料檔過期檢查');
  const r = spawnSync(py.cmd, [generator, '--check'], {
    cwd: repoRoot, encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
  });
  const output = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
  if (r.status === 0) return undefined;
  if (r.status !== 1) assert.fail(`產生器沒有正常跑完（結束代碼 ${r.status}）：\n${output}`);
  const message = `資料檔過期了，玩家會看到舊的天氣清單（不會壞）。\n${output}`;
  if (STRICT) assert.fail(message);
  t.diagnostic(`提醒：${message.replace(/\n/g, ' ｜ ')}`);
  return undefined;
});
