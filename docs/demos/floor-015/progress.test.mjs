// AI-assisted local regression. Run with node --test progress.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';

function storage() {
  const data = new Map();
  return {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
}

test('dev world and boss share a tab snapshot without changing normal progress', async t => {
  for (const key of ['localStorage', 'sessionStorage', 'location']) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
    Object.defineProperty(globalThis, key, {value:storage(), configurable:true, writable:true});
  }
  const seed = JSON.stringify({player:{level:42,col:1234},world_flags:{foreign:true}});
  localStorage.setItem('sao_save_state', seed);
  location.search = '?lang=en&dev=1';
  const world = await import('./world-data.js');
  const progress = await import('./progress.js');
  assert.equal(progress.readProgress(), seed);
  const state = world.loadPersistedState();
  state.weaponId = 'rapier';
  world.persistState(state);
  assert.equal(world.loadPersistedState().weaponId, 'rapier');
  assert.equal(progress.floorQuery('en'), '?lang=en&dev=1');
  assert.equal(progress.floorQuery('zh'), '?dev=1');
  const boss = await import('./progress.js?boss');
  const save = JSON.parse(boss.readProgress());
  save.world_flags.flag_f015_boss_cleared = true;
  boss.writeProgress(save);
  assert.equal(world.loadPersistedState().world_flags.flag_f015_boss_cleared, true);
  assert.equal(localStorage.getItem(world.SAVE_KEY), seed);
  sessionStorage.setItem = () => { throw Error('quota'); };
  world.persistState(state);
  assert.equal(localStorage.getItem(world.SAVE_KEY), seed);
  location.search = '?dev=0';
  const normal = await import('./progress.js?normal');
  assert.equal(normal.readProgress(), seed);
  assert.equal(normal.floorQuery('zh'), '');
  assert.equal(normal.floorQuery('en'), '?lang=en');
  normal.writeProgress({ordinary:true});
  assert.deepEqual(JSON.parse(localStorage.getItem(world.SAVE_KEY)), {ordinary:true});
});
