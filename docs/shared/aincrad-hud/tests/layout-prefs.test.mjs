// node --test "docs/shared/aincrad-hud/tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY, CONTROLS, LIMITS, emptyPrefs, sanitize, loadPrefs, savePrefs,
  getOverride, setOverride, resetPrefs, placeWithin, orientationOf,
} from '../layout-prefs.js';

// 最小的 localStorage 替身。
function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem:k => (m.has(k) ? m.get(k) : null),
    setItem:(k, v) => m.set(k, String(v)),
    removeItem:k => m.delete(k),
    dump:() => Object.fromEntries(m),
  };
}

test('鍵名固定、跟樓層存檔分開', () => {
  assert.equal(STORAGE_KEY, 'aincrad-hud.layout.v1');
  assert.ok(!STORAGE_KEY.startsWith('sao_'));
});

test('方向判斷：高大於寬是直向，正方形算橫向', () => {
  assert.equal(orientationOf(411, 830), 'portrait');
  assert.equal(orientationOf(941, 415), 'landscape');
  assert.equal(orientationOf(500, 500), 'landscape');
});

test('沒有存過或沒有 localStorage：回傳空的預設', () => {
  assert.deepEqual(loadPrefs(memoryStorage()), emptyPrefs());
  assert.deepEqual(loadPrefs(null), emptyPrefs());
  assert.deepEqual(loadPrefs(undefined), emptyPrefs());
});

test('壞掉的資料不丟例外：JSON 錯誤、版本不符、型別錯誤都回預設', () => {
  for (const bad of ['{', '"x"', '[]', JSON.stringify({ v:2, portrait:{ attack:{ dx:5 } } }), JSON.stringify({ v:1, portrait:'x' })]) {
    assert.deepEqual(loadPrefs(memoryStorage({ [STORAGE_KEY]:bad })), emptyPrefs(), bad);
  }
  const throwing = { getItem() { throw new Error('denied'); } };
  assert.deepEqual(loadPrefs(throwing), emptyPrefs());
});

test('sanitize：未知項目丟掉、數值夾在範圍內、預設值不存', () => {
  const out = sanitize({ v:1, landscape:{
    attack:{ dx:10.6, dy:-3, scale:9, opacity:0 },
    hacker:{ dx:1 },
    jump:{ dx:0, dy:0, scale:1, opacity:1 },
    dodge:{ dx:'1', dy:NaN, scale:Infinity },
  } });
  assert.deepEqual(out.landscape.attack, { dx:11, dy:-3, scale:LIMITS.scale[1], opacity:LIMITS.opacity[0] });
  assert.equal(out.landscape.hacker, undefined);
  assert.equal(out.landscape.jump, undefined);
  assert.equal(out.landscape.dodge, undefined);   // 全部回到預設
  assert.deepEqual(out.portrait, {});
});

test('直向、橫向各存一份，互不影響', () => {
  let p = emptyPrefs();
  p = setOverride(p, 'landscape', 'attack', { dx:40 });
  assert.deepEqual(getOverride(p, 'landscape', 'attack'), { dx:40, dy:0, scale:1, opacity:1 });
  assert.deepEqual(getOverride(p, 'portrait', 'attack'), { dx:0, dy:0, scale:1, opacity:1 });
});

test('setOverride 不改原本物件；未知項目或方向被忽略', () => {
  const p = emptyPrefs();
  const q = setOverride(p, 'portrait', 'jump', { scale:1.2 });
  assert.deepEqual(p, emptyPrefs());
  assert.equal(q.portrait.jump.scale, 1.2);
  assert.deepEqual(setOverride(q, 'portrait', 'nope', { dx:1 }), q);
  assert.deepEqual(setOverride(q, 'sideways', 'jump', { dx:1 }), q);
});

test('resetPrefs：單一項目或整個方向', () => {
  let p = setOverride(emptyPrefs(), 'portrait', 'jump', { dx:5 });
  p = setOverride(p, 'portrait', 'menu', { dy:5 });
  p = setOverride(p, 'landscape', 'menu', { dy:7 });
  const one = resetPrefs(p, 'portrait', 'jump');
  assert.deepEqual(Object.keys(one.portrait), ['menu']);
  const all = resetPrefs(p, 'portrait');
  assert.deepEqual(all.portrait, {});
  assert.equal(all.landscape.menu.dy, 7);
});

test('save／load 來回一致；全部預設時刪掉鍵', () => {
  const s = memoryStorage();
  const p = setOverride(emptyPrefs(), 'landscape', 'minimap', { scale:1.3, opacity:.6, dx:-20 });
  assert.equal(savePrefs(p, s), true);
  assert.deepEqual(loadPrefs(s), p);
  assert.equal(savePrefs(resetPrefs(p, 'landscape'), s), true);
  assert.deepEqual(s.dump(), {});
});

test('save 失敗（空間滿）回 false、不丟例外', () => {
  const full = { setItem() { throw new Error('QuotaExceededError'); }, removeItem() {} };
  assert.equal(savePrefs(setOverride(emptyPrefs(), 'portrait', 'jump', { dx:1 }), full), false);
});

test('placeWithin：加上位移後夾在可用範圍內', () => {
  const box = { left:0, top:0, right:400, bottom:800 };
  assert.deepEqual(placeWithin([100, 100], { dx:20, dy:-10 }, 30, box), [120, 90]);
  assert.deepEqual(placeWithin([100, 100], { dx:-500, dy:5000 }, 30, box), [30, 770]);
  // 寬度比項目還小時那一軸置中，不會算出 NaN 或反向；高度還夠的那一軸照常夾住
  assert.deepEqual(placeWithin([10, 10], { dx:0, dy:0 }, 300, box), [200, 300]);
});

test('每個可自訂項目都有中英名稱', async () => {
  const { CONTROL_NAMES } = await import('../layout-prefs.js');
  for (const id of CONTROLS) assert.equal(CONTROL_NAMES[id].length, 2, id);
});
