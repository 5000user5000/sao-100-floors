import test from 'node:test';
import assert from 'node:assert/strict';
import { oreCount, oreReady, oreWanted } from '../quest-rules.js';

test('obsidian gathered before the quest counts as soon as the mill is stopped', () => {
  const flags = { f059_obsidian_shards: [0, 2, 5] };
  assert.ok(!oreReady(flags)); assert.ok(!oreReady({ ...flags, q1_accepted: true }), 'not before the brake is pulled');
  const braked = { ...flags, q1_accepted: true, q1_braked: true }; assert.ok(oreReady(braked)); assert.ok(!oreWanted(braked));
});
test('too few pieces: the rest is still wanted', () => { const flags = { q1_braked: true, f059_obsidian_shards: [1] }; assert.equal(oreCount(flags), 1); assert.ok(oreWanted(flags)); assert.ok(!oreReady(flags)); });
test('the vein by the outpost is enough alone, with old saves too', () => { assert.ok(oreReady({ q1_braked: true, q1_has_ore: true })); assert.ok(oreWanted({ q1_braked: true })); });
test('nothing is wanted once the mill turns', () => { const flags = { q1_braked: true, flag_f059_windmill_three_repaired: true, f059_obsidian_shards: [1, 2, 3] }; assert.ok(!oreReady(flags) && !oreWanted(flags)); });
