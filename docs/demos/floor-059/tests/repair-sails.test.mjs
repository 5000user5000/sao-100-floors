import test from 'node:test';
import assert from 'node:assert/strict';
import { SAILS, SAIL_NAMES, createSails } from '../danac-puzzles.js';
test('six sails; every level starts out of balance, can be solved, and the hints lead there', () => {
  assert.equal(SAIL_NAMES.length, 6);
  for (const level of Object.keys(SAILS)) {
    const g = createSails(level); assert.equal(g.own.length, 6); assert.ok(!g.solved()); assert.ok(g.solutions().length > 0 && g.solutions().length < 12, `${level}: ${g.solutions().length}`);
    for (let n = 0; n < 4 && !g.solved(); n++) { const [i, to] = g.hint(); if (to) g.place(i, ...to); else g.clear(i); }
    assert.ok(g.solved(), level); const p = g.pull(); for (const s of [0, 1, 2]) assert.equal(p[s], p[s + 3]);
  }
});
