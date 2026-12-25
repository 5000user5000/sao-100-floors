// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryAdapter, openSave } from '../../docs/shared/aincrad-save/save.js';
import { initial, mend, fresh, openRun, restoreProgress, writeProgress } from '../../docs/demos/floor-068/progress.js';

function storage(t) {
  const adapter = memoryAdapter();
  const save = openSave({ floor: 68, adapter, legacy: null, channel: null });
  t.after(() => save.close());
  return async (state, options) => {
    const result = await save.patch(w => writeProgress(w, state, options));
    assert.ok(result.ok, result.reason);
    return result.doc;
  };
}
const bells = { f068_bell_birth: true, f068_bell_rest: true, reached: true };
const won = { ...bells, f068_mourner_defeated: true, f068_relieved: true, pendingClear: true };

test('a shared save restores a missing local snapshot before the first rest', async t => {
  const write = storage(t);
  const before = await write(mend({ ...won, f068_door_towerFoot: true, f068_fire_watch: true }));
  const local = restoreProgress(initial(), before);
  assert.ok(local.reached && local.f068_mourner_defeated && local.f068_relieved);
  assert.ok(local.f068_door_towerFoot && local.f068_fire_watch);
  assert.equal(local.pendingClear, undefined);
  const after = await write(local);
  for (const key of ['world_flags', 'inventory', 'progression']) assert.deepEqual(after[key], before[key]);
});

test('a stale tab cannot undo an ending, restore a kneeling boss, or move a car on rest', async t => {
  const write = storage(t);
  const stale = mend({ ...bells, f068_waiting: true });
  await write(stale);
  const first = await write(mend({ ...won, f068_car_down: true }), { carMoved: true });
  const other = await write(stale);
  assert.deepEqual(first.world_flags, other.world_flags);
  assert.equal(other.world_flags.flag_f068_waiting, false);
  assert.equal(other.world_flags.flag_f068_car_down, true);
  const up = await write(stale, { carMoved: true });
  assert.equal(up.world_flags.flag_f068_car_down, false);
  const latest = await write(mend({ ...won, f068_morning: true }));
  assert.equal(latest.world_flags.flag_f068_morning, false);
  assert.deepEqual(latest.inventory, first.inventory);
});

test('pre-migration kneeling save, ordinary door progress, and intentional replay are distinct', async t => {
  const write = storage(t);
  const doc = await write(mend({ ...bells, f068_waiting: true }));
  delete doc.world_flags.flag_f068_reached;
  const restored = restoreProgress(mend({ f068_lamp: true, plates: 7 }), doc);
  assert.ok(restored.reached && restored.f068_waiting && restored.f068_lamp);
  assert.equal(restored.plates, 7);
  assert.equal(restored.pendingClear, undefined);
  const replay = restoreProgress(mend({ replay: true }), doc);
  assert.ok(fresh(replay));
  assert.equal(replay.f068_waiting, false);
  const after = await write(replay);
  assert.equal(after.world_flags.flag_f068_waiting, true);
  assert.deepEqual(after.progression.cleared_bosses, []);
});

test('a pre-fix clear with lost booleans recovers both bells without minting a reward', async t => {
  const write = storage(t);
  const doc = await write(mend(won));
  doc.world_flags = {};
  const recovered = restoreProgress(initial(), doc);
  assert.ok(recovered.f068_mourner_defeated && recovered.reached && recovered.f068_bell_birth && recovered.f068_bell_rest);
  assert.equal(recovered.pendingClear, undefined);
});

test('a damaged cache is preserved until explicit restart and stale tabs cannot overwrite it', () => {
  let text = '{broken';
  const store = { getItem: () => text, setItem: (_, value) => { text = value; } };
  const broken = openRun(store);
  assert.equal(broken.save(initial()), false);
  assert.equal(text, '{broken');
  broken.restart();
  const first = openRun(store), second = openRun(store);
  assert.equal(first.state.replay, true);
  assert.equal(first.save(mend(won)), true);
  assert.equal(second.save(initial()), false);
  first.acknowledge();
  const latest = openRun(store).state;
  assert.equal(latest.pendingClear, undefined);
  assert.equal(latest.f068_mourner_defeated, true);
});

test('hotkeys reserve F and Q for tower actions while the loaf has a dedicated key', async () => {
  const { bindings } = await import('../../docs/demos/floor-068/control.js');
  assert.equal(bindings.KeyC, 'eat');
  assert.equal(bindings.KeyF, undefined);
  assert.equal(bindings.KeyQ, undefined);
});
