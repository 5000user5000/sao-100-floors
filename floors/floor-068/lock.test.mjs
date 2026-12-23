// Floor 068 · MIT · AI-assisted · human_reviewed: false
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLockpick } from '../../docs/shared/puzzles/puzzles.js';
import { createClues } from '../../docs/demos/floor-068/lock.js';
import { city } from '../../docs/demos/floor-068/level/index.js';

const seeded = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const inside = (angle, [from, to]) => [-720, -360, 0, 360, 720].some(k => angle + k >= from - 1e-9 && angle + k <= to + 1e-9);

// Play from the marks on the dial alone. The answer is only read to check that they never lie.
test('the marks never rule out the answer and are enough to open every lock', () => {
  let most = 0;
  for (let seed = 1; seed <= 400; seed++) for (const tier of [1, 2, 3, 4]) {
    const lock = createLockpick({ tier, rng: seeded(seed * 7919 + tier) }), clues = createClues(lock);
    let tries = 0;
    while (lock.state.status === 'playing') {
      assert.ok(++tries < 60, `seed ${seed} tier ${tier}`);
      const slot = lock.state.slots[lock.state.stage], mid = clues.arc ? (clues.arc[0] + clues.arc[1]) / 2 : 0, beat = (clues.band[0] + clues.band[1]) / 2;
      const r = lock.attempt((mid % 360 + 360) % 360, beat);
      assert.ok(r.ok);
      if (r.result !== 'miss') { clues.clear(); continue; }
      clues.learn(mid, beat, r.why);
      assert.ok(inside(slot.angle, clues.arc), `angle lost: seed ${seed} tier ${tier}`);
      assert.ok(slot.at + lock.tier.window >= clues.band[0] && slot.at <= clues.band[1], `beat lost: seed ${seed} tier ${tier}`);
    }
    if (tier === 2) most = Math.max(most, tries);
  }
  assert.ok(most <= 14, `a tier 2 box took ${most} tries`);
});

test('the registry box is the only locked one and has a real tier', () => {
  const locked = city.finds.filter(f => f.lock);
  assert.deepEqual(locked.map(f => f.id), ['locked']);
  assert.ok(createLockpick({ tier: locked[0].tier }).tier);
  assert.ok(city.props.some(p => p.id === 'locked' && p.name === 'chest'));
});
