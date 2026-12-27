// 招式物理效果的檢查：每個首領的每一擊、每種怪物的每一招都有配方，而且配方寫得對。無需瀏覽器。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crowns } from './crown-plan.js';
import { planOf, wilds } from './duel-plan.js';
import { arms, recipeOf, scenes, strikes, stuffs } from './strikes-plan.js';
import { palette, score } from './strikes-score.js';

const plans = { ...Object.fromEntries(wilds.map((q) => [q.kind, planOf(q.kind)])), ...crowns };
// 規則真的會送出這些事件。heard 由 clash.js 轉給鹿神。
const rules = readFileSync(new URL('./duel.js', import.meta.url), 'utf8');
for (const [event, [name, from, to]] of Object.entries(scenes)) {
  const type = event.split('.')[1];
  assert(type === 'heard' || rules.includes(`tell('${type}'`), `沒有 ${type} 這個事件`);
  assert(score[name]?.some((o) => o[1] >= from && o[1] <= to), `${event} 沒有東西可放`);
}
// 反過來，每一份演出都要有人放，不能只有資料。
const staged = new Set(Object.values(scenes).map(([name]) => name));
for (const name of Object.keys(score)) {
  const [kind, id] = name.split('.');
  assert(staged.has(name) || plans[kind].moves.some((m) => m.id === id), `${name} 有演出，但遊戲不會放`);
}
// 反制用的短招沒有影片，照 strikes-plan.js 的配方。
const lone = new Set(['azrael.reversal', 'lancer.repel', 'lancer.crown']);
let hits = 0;
for (const kind of Object.keys(strikes)) {
  const plan = plans[kind];
  assert(plan?.moves, `${kind} 不是會出招的怪物`);
  assert(arms[kind], `${kind} 沒有兵器`);
  const moves = new Set(plan.moves.map((m) => m.id));
  for (const m of plan.moves) {
    if (m.hits) {
      assert(recipeOf(kind, m.id, { type: 'blow', move: m.id }), `${kind}.${m.id}`);
      hits++;
    } else
      for (const b of m.beats ?? [])
        if (['blow', 'ore', 'cut'].includes(b.do)) {
          const e = { blow: { type: 'smash', key: b.key }, ore: { type: 'ore', key: b.key }, cut: { type: 'slice' } }[b.do];
          assert(recipeOf(kind, m.id, e), `${kind}.${m.id}.${b.key ?? 'cut'} 沒有配方`);
          hits++;
        }
  }
  for (const [name, r] of Object.entries(strikes[kind])) {
    const [move] = name.split('.');
    assert(move === '*' || moves.has(move), `${kind} 沒有 ${move} 這一招`);
    for (const k of ['bits', 'rain']) if (r[k]) assert(stuffs.includes(r[k][0]), `${kind}.${name} 的 ${r[k][0]}`);
    for (const v of Object.values(r).flat()) assert(typeof v === 'string' || (Number.isFinite(v) && v >= 0), `${kind}.${name}`);
    // 單次的火星和碎石有上限，手機才跑得動。
    assert((r.rock?.[0] ?? 0) <= 80 && (r.spark?.[0] ?? 0) <= 200, `${kind}.${name} 太多`);
  }
}
assert.equal(Object.keys(strikes).length, 18);
// 逐格演出：每一招都有一份，格數由小到大，數字讀得懂，同一格不會一次放太多。
let cues = 0;
for (const kind of Object.keys(strikes))
  for (const m of plans[kind].moves) if (!lone.has(`${kind}.${m.id}`)) assert(score[`${kind}.${m.id}`]?.length, `${kind}.${m.id} 沒有逐格演出`);
for (const [name, list] of Object.entries(score)) {
  let last = 0,
    burst = new Map();
  for (const o of list) {
    assert(o.length === 16 && o.every(Number.isInteger), `${name} 欄位`);
    const [k, f, , , , , , , , , many, , , color] = o;
    assert(k >= 0 && k < 11 && f >= last && f < 600 && many > 0 && palette[color], `${name} 第 ${f} 格`);
    last = f;
    if (k < 2) burst.set(f, (burst.get(f) ?? 0) + many);
    cues++;
  }
  // 塵土和火的池子有 760 片。
  assert(Math.max(0, ...burst.values()) <= 400, `${name} 一次太多塵土`);
}
console.log(`score ok: ${Object.keys(score).length} moves, ${cues} cues`);
console.log(`strikes ok: 18 foes, ${hits} hits, ${Object.values(strikes).reduce((n, o) => n + Object.keys(o).length, 0)} recipes`);
