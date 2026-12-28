// 她每一招落下的樣子（boss/fx/blows.mjs）：有沒有漏、連斬的劍痕疊不疊得成形。
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEIGHT, angleOf } from '../boss/fx/blows.mjs';
const { CFG } = await import('../boss/rules/combat.mjs');

// 一道劍痕在畫面上是一條線，來回同一條，所以只看 180 度以內
const line = k => (((WEIGHT[k].scar[2]?.deg ?? angleOf(WEIGHT[k].cut)) % 180) + 180) % 180;
const gaps = keys => {
  const a = keys.map(line).sort((x, y) => x - y);
  return a.map((v, i) => (i ? v - a[i - 1] : v + 180 - a.at(-1)));
};

test('她會出的每一招都有寫落下時的樣子', () => {
  const picks = [...CFG.boss.pick.flatMap(p => Object.keys(p)), ...CFG.boss.combos.flat(2)],
    all = new Set(picks.flatMap(k => [k, CFG.moves[k].then, CFG.moves[CFG.moves[k].then]?.then].filter(Boolean)));
  // 四招連擊另有一套（last-arts-fx.mjs）；靜心是等人先動手，反斬那一劍寫在 riposte
  for (const k of all) if (!CFG.moves[k].art && k !== 'stance') assert.ok(WEIGHT[k], CFG.moves[k].name ?? k);
  assert.ok(WEIGHT.riposte);
});

test('用劍打的每一招都有劍痕：手機直拿時，貼著地的弧光只看得到一條邊', () => {
  for (const [k, w] of Object.entries(WEIGHT)) if (w.cut || w.thrust) assert.ok(w.scar, k);
});

test('霜華三疊疊成霜花：三道劍痕剛好各隔 60 度', () => {
  for (const g of gaps(['triple', 'triple2', 'triple3'])) assert.ok(Math.abs(g - 60) < 1.5, String(g));
});

test('散華疊成五瓣花：五道劍痕剛好各隔 36 度', () => {
  for (const g of gaps(['flurry', 'flurry2', 'flurry3', 'flurry4', 'flurry5'])) assert.ok(Math.abs(g - 36) < 1.5, String(g));
});

test('份量有分級：極光斷最大，連斬的前幾劍最輕', () => {
  const sag = k => WEIGHT[k].sag;
  for (const k of ['triple', 'flurry', 'refuse', 'salute', 'chop', 'fall', 'roots']) assert.ok(sag(k) <= sag('aurora'), k);
  for (const k of ['triple', 'triple2', 'flurry', 'flurry2', 'flurry3', 'flurry4']) assert.ok(sag(k) < sag('refuse'), k);
  // 平常招式的石板不能比終末的還大
  for (const [k, w] of Object.entries(WEIGHT)) if (w.slab) assert.ok(w.slab[0] <= 8, k);
});
