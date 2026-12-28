// 第 3 層劇情資料檢查：任務定義、對話中英齊全、選項都有對應動作、商店沒有套利。
// 執行：node --test docs/demos/floor-003/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTS, FLAGS, ITEMS, CAST_INFO, TALK, SHELVES } from '../story.js';
import { defineQuests, createQuestLog } from '../../../shared/quest-log/quest-log.js';
import { createShop } from '../../../shared/shop/shop.js';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const town = read('town.js'), game = read('game.js');

// 走遍任務狀態、旗標與持有物的組合
const quests = Object.fromEntries(QUESTS.map(q => [q.id, [null, ...q.steps.map(s => s.id), 'done']]));
function* states() {
  const combos = Object.entries(quests);
  for (const [id, steps] of combos) for (const cur of steps) for (const flags of [[], Object.values(FLAGS)]) for (const have of [0, 5]) for (const path of [null, 'build', 'shift']) {
    const step = (q) => (q === id ? (cur === 'done' ? null : cur) : null), st = (q) => (q === id ? (cur === null ? 'unknown' : cur === 'done' ? 'done' : 'active') : 'unknown');
    yield { st, step, has: (f) => flags.includes(f), n: () => have, col: have ? 9999 : 0, hung: have ? 3 : 1, met: true, muffled: !!have, nestKnown: !!have, guildName: 'X', path, shifts: 1, faction: 'dark', mud: ['mist', 'nest', 'rock'][have ? 1 : 0], treent: !!have, fare: 5, weight: '9.5', sword: '3.1', enh: have ? 3 : 1, venom: false, weapon: ['劍', 'sword'], price: () => 10, anti: have };
  }
}
const nodes = { owen: ['', 'path', 'confront', 'muffled', 'deliver'], clerk: ['', 'name'], ram: ['', 'wrist', 'guess'], tor: ['', 'back'], squad: ['', 'share'] };
const walk = (fn) => { for (const S of states()) for (const who of Object.keys(TALK)) for (const node of nodes[who] || ['']) fn(TALK[who](S, node), who, node); };

test('任務定義通過 S15 檢查，能依序走完並領獎', async () => {
  const defs = defineQuests(QUESTS); assert.equal(defs.size, 4); assert.deepEqual(Object.fromEntries(QUESTS.map(q => [q.id, q.reward.col])), { 'jade-key': 600, 'mist-bells': 400, 'guild-charter': 500, 'last-pull': 300 }, '報酬與 design-spec.yaml 一致'); let raw = null;
  const log = createQuestLog({ quests: defs, storage: { getItem: () => raw, setItem: (_, v) => { raw = v; } }, flags: () => true, lock: (_, fn) => Promise.resolve().then(fn) });
  for (const q of QUESTS) { await log.accept(3, q.id); for (const s of q.steps) { assert.ok(s.en, `${q.id}/${s.id} 缺英文`); assert.ok((await log.advance(3, q.id, s.id)).ok); } assert.equal(log.state(3, q.id), 'ready'); assert.ok((await log.claim(3, q.id)).col > 0); assert.equal(await log.claim(3, q.id), null, '獎勵只發一次'); }
});

test('每句對話與選項都有中英文，沒有 undefined', () => {
  walk((t, who, node) => {
    assert.ok(t && Array.isArray(t.say) && t.say.length, `${who}/${node} 沒有台詞`);
    for (const l of [...t.say, ...t.rows.map(r => r.t), ...t.rows.map(r => r.sub).filter(Boolean)]) { assert.equal(l.length, 2, `${who}/${node}: ${l}`); for (const s of l) { assert.equal(typeof s, 'string'); assert.ok(s.length); assert.doesNotMatch(s, /undefined|NaN|\[object/); } if (!/^[\d\s+−-]*Col$/.test(l[0])) assert.match(l[0], /[\u4e00-\u9fff]/); }
  });
});

test('每個選項都有對應的動作', () => {
  const act = town.slice(town.indexOf('const ACT = {'), town.indexOf('// ------------------------------------------------------------------ 互動目標')), acts = new Set(); walk((t) => t.rows.forEach(r => acts.add(r.act)));
  for (const a of acts) { if (/^npc:/.test(a) || a === 'noop' || a === 'close') continue; if (/^(buy|sell):/.test(a)) { const [, shop, item] = a.split(':'); assert.ok(SHELVES[shop]?.shelf[item], a); continue; } assert.ok(act.includes(`'${a}'`) || new RegExp(`\\b${a}:`).test(act), `沒有處理 ${a}`); }
  walk((t, who) => { for (const r of t.rows) if (/^npc:./.test(r.act)) assert.ok((nodes[who] || []).includes(r.act.slice(4)), `${who} 沒有節點 ${r.act}`); });
});

test('NPC 都有中英名稱；原著人物不登場也不開口', () => {
  for (const [k, c] of Object.entries(CAST_INFO)) { assert.ok(TALK[k], `${k} 沒有對話`); assert.equal(c.n.length, 2); }
  const text = JSON.stringify(CAST_INFO) + read('story.js').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  for (const name of ['桐人', '亞絲娜', '基滋梅爾', '牙王', '林德', '莫爾特', 'Kirito', 'Asuna', 'Kizmel', 'Kibaou', 'Lind', 'Morte', 'Argo']) assert.ok(!new RegExp(`(?<![a-z_])${name}(?![a-z_])`).test(text), `出現原著人物：${name}`);
});

test('商店：道具都存在，買進再賣出不會賺錢', () => {
  let col = 1e6; const bag = {}, all = [];
  for (const [id, s] of Object.entries(SHELVES)) all.push(createShop({ id, shelf: s.shelf, sellRatio: 0.5, basePrice: (i) => (s.buys.includes(i) ? ITEMS[i]?.base : undefined), isKey: (i) => !!ITEMS[i]?.key, now: () => 0, wallet: { col: () => col, add: (n) => { col += n; } }, inventory: { count: (i) => bag[i] || 0, add: (i, n) => { bag[i] = (bag[i] || 0) + n; return true; }, remove: (i, n) => { bag[i] -= n; return true; } } }));
  for (const s of Object.values(SHELVES)) for (const i of [...Object.keys(s.shelf), ...s.buys]) assert.ok(ITEMS[i], `沒有道具 ${i}`);
  for (const a of all) for (const b of all) for (const i of Object.keys(ITEMS)) { const p = a.quote(i).buy, q = b.quote(i).sell; if (p != null && q != null) assert.ok(q < p, `${i}: 買 ${p} 賣 ${q}`); }
});

test('程式用到的字串鍵都有中英文', async () => {
  const { tr } = await import('../i18n.js'); const keys = new Set();
  for (const src of [game, town, read('foes.js')]) for (const m of src.matchAll(/\bT\('([a-z0-9]+\.[A-Za-z0-9.]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
  for (const m of game.matchAll(/setObjective\('([^']+)', '([^']+)'/g)) { keys.add(m[1]); keys.add(m[2]); } for (const m of read('index.html').matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of read('foes.js').matchAll(/ctx\.wake\(B, '([^']+)', '([^']+)'\)/g)) { keys.add(m[1]); keys.add(m[2]); }
  assert.ok(keys.size > 90, `只找到 ${keys.size} 個鍵`);
  for (const k of keys) for (const lang of ['zh', 'en']) assert.notEqual(tr(lang, k), k, `缺字串 ${lang}:${k}`);
});

test('共用選單的中文字在英文模式都有對照', async () => {
  const { sharedEn } = await import('../i18n.js'); const { settingsPanel, quality } = await import('../../../shared/aincrad-ui/menu.js');
  const text = (h) => [...h.matchAll(/aria-label="([^"]*)"|>([^<>]+)</g)].map(m => m[1] ?? m[2]).filter(t => /[\u4e00-\u9fff]/.test(t));
  for (const t of [...text(settingsPanel({ quality: 'auto', effects: 70, ambient: 80 })), ...Object.values(quality), '角色', '裝備', '技能', '日誌', '地圖', '設定']) assert.doesNotMatch(sharedEn(t), /[\u4e00-\u9fff]/, t);
  assert.equal(sharedEn('點欄位登錄或交換，點已選欄位解除。下拉可改鍵。'), 'Tap a slot to assign or swap, tap the selected slot to clear it. The list changes its key.');
});

test('三隻 Boss 的前搖都不短於 0.8 秒（systems/progression-curve.yaml 平衡護欄）', () => {
  const foes = read('foes.js'), durs = [...foes.matchAll(/const dur = (Math\.max\([^)]*\)|[^;,]+)/g)].map(m => m[1]).filter(d => /fast/.test(d)); assert.ok(durs.length >= 3);
  for (const d of durs) assert.ok(new Function('fast', `return ${d}`)(0.88) >= 0.8, d);
  for (const src of [foes, game]) for (const m of src.matchAll(/telegraph\(\{[^}]*?\bdur: ([\d.]+)/g)) assert.ok(+m[1] >= 0.8, m[0].slice(0, 90));
});
