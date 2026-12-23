// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryAdapter, openSave } from '../../docs/shared/aincrad-save/save.js';
import { createMourner } from '../../docs/demos/floor-068/mourner.js';
import { createScenes } from '../../docs/demos/floor-068/scenes.js';
import { mend, writeProgress } from '../../docs/demos/floor-068/progress.js';

// A player who reloads a waiting snapshot can answer again from a second tab.
// Use the real dialogue action and save writer, with no renderer or browser storage.
async function answer(save) {
  const state = mend({
    reached: true, f068_waiting: true, f068_bell_birth: true, f068_bell_rest: true,
    f068_heights: true, f068_registry: true,
  });
  let page, write, film;
  const game = {
    state, pos: { x: 0, z: -164 }, camera: { aspect: 1.6 },
    scene: { add() {} }, audio: { music() {} }, walk: { gate() {} },
    talk: { say(p) { page = p; } }, hud: { say() {}, scene() {}, banner() {} },
    fight: { foes: [], reset() {} }, stage: { lamps() {}, relieve() {}, touchShadows() {} },
    folk: { rise() {} }, eye: { play: async () => true }, // Skip before the departure cue.
    stop() {}, place() {}, save() {}, record() { write = save.patch(w => writeProgress(w, state)); },
  };
  game.boss = createMourner(game);
  game.boss.reset();
  const scenes = createScenes(game);
  game.scenes = { handover(kind) { film = scenes.handover(kind); return film; } };
  game.boss.near()[0].use();
  page.choices.find(c => c.main).run();
  await film;
  assert.ok(state.f068_relieved && !state.f068_waiting);
  assert.deepEqual(game.boss.near(), []);
  assert.equal(game.busy, false);
  const result = await write;
  assert.ok(result.ok, result.reason);
  return result.doc;
}

test('two answers from the same waiting save grant a single blank nameplate', async t => {
  const save = openSave({ floor: 68, adapter: memoryAdapter(), legacy: null, channel: null });
  t.after(() => save.close());
  const id = 'item-f068-blank-nameplate';
  for (let i = 0; i < 2; i++) {
    const { progression, inventory } = await answer(save);
    assert.deepEqual(progression.cleared_bosses, [68]);
    assert.ok(progression.unlocked_floors.includes(69));
    assert.deepEqual(progression.last_attack_bonuses, [id]);
    assert.deepEqual(inventory.items.filter(it => it.item_id === id).map(it => it.qty), [1]);
  }
  // The bonus record, not the current bag quantity, prevents reissuing a spent reward.
  assert.ok((await save.patch(w => { w.removeItem(id, 1); })).ok);
  const replay = await answer(save);
  assert.ok(!replay.inventory.items.some(it => it.item_id === id));
});

test('shared flags cover every door without changing its local save key', async t => {
  const save = openSave({ floor: 68, adapter: memoryAdapter(), channel: null, legacy: null });
  t.after(() => save.close());
  const state = mend({ f068_door_towerFoot: true, f068_door_whiteGate: true });
  const original = structuredClone(state);
  const result = await save.patch(w => writeProgress(w, state));
  assert.ok(result.ok, result.reason);
  assert.deepEqual(state, original);
  const flags = result.doc.world_flags;
  const localKeys = Object.keys(state).filter(k => k.startsWith('f068_'));
  assert.equal(Object.keys(flags).length, localKeys.length);
  assert.ok(Object.keys(flags).every(k => /^flag_f068_[a-z0-9_]+$/.test(k)));
  for (const id of ['tower_foot','white_gate']) assert.equal(flags['flag_f068_door_'+id], true);
  for (const id of ['ambush_door','granary_gate','false_wall']) assert.equal(flags['flag_f068_door_'+id], false);
  assert.deepEqual(result.doc.progression.cleared_bosses, []);
});

test('only a pending completed encounter may retry the clear', async t => {
  const save = openSave({ floor: 68, adapter: memoryAdapter(), channel: null, legacy: null });
  t.after(() => save.close());
  const clear = { f068_bell_birth: true, f068_bell_rest: true, reached: true, f068_mourner_defeated: true };
  for (const s of [clear, {...clear, pendingClear:'true'}, {...clear, pendingClear:true, reached:false},
    {...clear, pendingClear:true, f068_bell_birth:false}, {...clear, pendingClear:true, f068_mourner_defeated:false}]) {
    const state = mend(s);
    assert.ok(!state.pendingClear);
    const result = await save.patch(w => writeProgress(w,state));
    assert.ok(result.ok, result.reason);
    assert.deepEqual(result.doc.progression.cleared_bosses, []);
    assert.deepEqual(result.doc.inventory.items, []);
  }
  const state = mend({...clear, pendingClear:true});
  const result = await save.patch(w => writeProgress(w,state));
  assert.ok(result.ok, result.reason);
  assert.deepEqual(result.doc.progression.cleared_bosses,[68]);
  assert.equal(result.doc.inventory.items.length,1);
});
