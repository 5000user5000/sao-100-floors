// 招式物理效果的檢查：每個首領的每一擊、每種怪物的每一招都有配方，而且配方寫得對。無需瀏覽器。
import assert from 'node:assert/strict';
import { crowns } from './crown-plan.js';
import { planOf, wilds } from './duel-plan.js';
import { arms, recipeOf, strikes, stuffs } from './strikes-plan.js';

const plans = { ...Object.fromEntries(wilds.map((q) => [q.kind, planOf(q.kind)])), ...crowns };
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
console.log(`strikes ok: 18 foes, ${hits} hits, ${Object.values(strikes).reduce((n, o) => n + Object.keys(o).length, 0)} recipes`);
