import test from 'node:test';
import assert from 'node:assert/strict';
import { BED, NAMES, TALKS, createNap, pickTalk } from '../danac-nap.js';
import { ELM, PATHS, ROAD_HALF } from '../danac-outside.js';

function nap(ready = true) { const log = [], seen = [[], []]; let over = 0; const n = createNap({ road: PATHS[0], ready: () => ready, walker: (i, q) => { if (q) seen[i].push(q); else seen[i].gone = true; }, say: (who, text) => log.push([who, text]), dark: () => {} }); return { n, log, seen, run(max = 60, until = () => false) { let t = 0; while (n.active && t < max && !until()) { n.update(1 / 30); t += 1 / 30; } return t; }, start: (more) => n.start({ then: () => over++, ...more }), get over() { return over; } }; }
test('two adventurers come, each says a line, and they go', () => {
  const k = nap(); k.start(); const t = k.run(); assert.equal(k.over, 1); assert.ok(t > 15 && t < 35, `${t}`);
  assert.deepEqual(k.log.filter(([who]) => NAMES.includes(who)).map(([, text]) => text), TALKS[0].slice(0, 2)); assert.ok(k.seen[0].gone && k.seen[1].gone);
  for (const list of k.seen) { const d = Math.min(...list.map((q) => Math.hypot(q.x - BED.x, q.z - BED.z))); assert.ok(d > 1.2 && d < 6, `passes at ${d}`); assert.ok(list.every((q) => Math.hypot(q.x - ELM.x, q.z - ELM.z) > 2)); }
});
test('it can be skipped and cancelled, and works without the bodies', () => { const a = nap(); a.start(); a.run(60, () => a.n.phase === 'come'); a.n.skip(); assert.ok(a.run() < 2); assert.equal(a.over, 1); const b = nap(); b.start(); b.run(60, () => b.n.phase === 'one'); b.n.cancel(); assert.ok(!b.n.active && b.over === 0); const c = nap(false); c.start(); c.run(); assert.equal(c.over, 1); assert.equal(c.seen[0].length, 0); });
test('the talk changes from nap to nap; that about Klaus only while he rests here', () => { const all = [0, 1, 2, 3, 4, 5].map((n) => pickTalk(n)); assert.equal(new Set(all).size, 4); assert.ok(!all.includes(TALKS[4])); assert.equal(pickTalk(0, true), TALKS[4]); });
test('the elm stands beside the main road and the bed is not on it', () => { const d = (q) => Math.min(...PATHS[0].map(([x, z]) => Math.hypot(x - q.x, z - q.z))); assert.ok(d(ELM) < 8 && d(ELM) > ROAD_HALF[0] + 2); assert.ok(d(BED) > ROAD_HALF[0]); });
