// Run with node --test docs/demos/floor-068/prototype.test.mjs
// Floor 068 · MIT · AI-assisted · @5000user5000
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Line3 } from '../floor-041/three.module.min.js';

globalThis.location = new URL('http://localhost/demos/floor-068/');
const { initial, ground, both, readProgress, prompts, objective } = await import('./routes.js');
const { conversation } = await import('./story.js');
const { encounter } = await import('./encounter.js');

test('A v0.3 save keeps both bells, shortcuts and the vestibule independent of the new objectives', () => {
  const legacy = { f068_ladder_down: true, f068_lift_ready: true, f068_pin: '已裝回',
    f068_birth_free: true, f068_birth_rung: true, f068_rest_rung: true, reached: true };
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => JSON.stringify(legacy) } });
  const s = readProgress('dolvarren-068-v02');
  assert.deepEqual(s, { ...initial(), ...legacy });
  assert.equal(ground(0, -12, 0, both(s)).area, 'bridge');
  assert.equal(ground(0, -12, 0, false), undefined);
  assert.equal(ground(-24, 11, -4, false).area, 'well');
  assert.equal(ground(-24, 12, -4, false).area, 'yard');
  assert.equal(ground(-20, 9, -4.35, false).area, 'nave');
  legacy.f068_lorn = true;
  assert.equal(readProgress('damaged').f068_lorn, false);
});

test('Mira accepts a rubbing with or without Oren’s paper. Walking away never advances the quest', () => {
  for (const paper of [false, true]) {
    const state = initial();
    conversation('oven', state);
    assert.deepEqual(state, initial());
    for (const id of paper ? ['desk', 'mason', 'oven'] : ['mason', 'oven']) {
      const choice = conversation(id, state);
      state[choice.flag] = true;
    }
    assert.equal(state.f068_paper, paper);
    assert.ok(state.f068_lorn && state.f068_rubbing);
    assert.equal(conversation('oven', state).flag, undefined);
    assert.equal(both(state), false);
  }
});

test('A pending rubbing gives return directions even after both bells and the vestibule', () => {
  const s = {
    ...initial(),
    f068_birth_free: true, f068_birth_rung: true, f068_pin: '已裝回', f068_rest_rung: true,
    f068_rubbing: true, reached: true,
  };
  assert.match(objective('well', s), /東側石階回廣場.*向南到聚落/);
  assert.match(objective('square', s), /向南.*把拓片交給米拉/);
  assert.match(objective('hearth', s), /拓片帶到爐邊/);
  s.f068_lorn = true;
  assert.match(objective('square', s), /已抵達前廳/);
});

// Drive the same encounter as the WebGL client, without a renderer or audio device.
// The test sword stays straight so a single cut overlaps the target for many ticks.
function yard(dt = 1 / 60) {
  const state = { ...initial(), f068_birth_free: true, f068_birth_rung: true, f068_rubbing: true };
  const body = new Group(), blade = new Line3();
  const pos = body.position;
  pos.set(-24, -4, 12.6);
  function wield() {
    blade.start.set(0, 0.94, -0.52).applyQuaternion(body.quaternion).add(pos);
    blade.end.set(0, 0.94, -1.84).applyQuaternion(body.quaternion).add(pos);
  }
  const none = () => {};
  let time = 0, saves = 0;
  const fight = encounter({
    hero: { body, blade, wield }, hound: { body: new Group(), pose: none },
    audio: { tone: none, growl: none, rustle: none },
    fx: { clear: none, aim: none, animate: none, burst: none, sweep: none },
    save: () => saves++, notice: none, stopMoving: none, state,
  });
  function tick(x = 0, z = 0) {
    const delta = fight.delta(dt);
    if (fight.status.active) fight.advance(delta, x, z, (dx, dz) => {
      if (ground(pos.x + dx, pos.z + dz, pos.y, false)) {
        pos.x += dx;
        pos.z += dz;
      }
    });
    time += delta;
    fight.animate(time, delta);
  }
  function until(condition) {
    for (let i = 0; i < 12 / dt; i++) {
      if (condition(fight.status)) return;
      tick();
    }
    assert.fail('Timed out waiting in ' + fight.status.phase);
  }
  tick();
  return { fight, state, pos, tick, until, saves: () => saves };
}

test('A missed swing costs stamina. A sidestep avoids the locked pounce and crossing the sill disengages', () => {
  const { fight, tick, until, state } = yard();
  fight.request('cut');
  until(s => s.phase === 'windup');
  assert.equal(fight.status.enemy, 100);
  assert.ok(fight.status.stamina < 100);
  until(s => s.phase === 'strike');
  fight.request('evade');
  until(s => s.phase === 'recover');
  assert.equal(fight.status.hp, 100);
  for (let i = 0; i < 90; i++) tick(0, -1);
  assert.ok(!fight.status.active && !state.f068_hound_cleared);
});

test('Defeat returns to the well without losing bells or the rubbing', () => {
  const { fight, pos, state, saves, until } = yard();
  until(s => !s.hp);
  until(s => !s.active);
  assert.equal(ground(pos.x, pos.z, pos.y, false).area, 'well');
  assert.equal(fight.status.hp, 100);
  assert.ok(state.f068_birth_rung && state.f068_rubbing);
  assert.equal(saves(), 0);
});

for (const fps of [20, 60, 120]) {
  test('One hit per swing, one save on victory, optional replay at ' + fps + ' Hz', () => {
    const { fight, tick, state, saves, pos } = yard(1 / fps);
    let hits = 0;
    for (let i = 0; i < 15 * fps && fight.status.active; i++) {
      if (pos.distanceTo(fight.enemy) < 2.35) fight.request('cut');
      const before = fight.status.enemy;
      tick();
      if (fight.status.enemy < before) hits++;
    }
    assert.equal(hits, 5);
    assert.equal(saves(), 1);
    assert.ok(state.f068_hound_cleared && fight.canReplay);
    assert.ok(prompts(state).tracks);
    tick();
    assert.equal(fight.status.active, false);
    fight.rematch();
    tick();
    assert.ok(fight.status.active && state.f068_hound_cleared);
  });
}
