// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { quarterAt, stepAt } from '../../docs/demos/floor-068/areas.js';
import { createMechanisms } from '../../docs/demos/floor-068/mechanisms.js';
import { initial } from '../../docs/demos/floor-068/progress.js';

test('the chapel is audible through the glass and its stone rim, not across the plaza', () => {
  const walk = createWalk(city);
  function steps(x, y, z) {
    const { y: ground, floor } = walk.floorAt(x, z, y);
    assert.ok(Math.abs(ground - y) < 0.3);
    const p = new Vector3(x, ground, z);
    return stepAt(quarterAt(p), p, floor);
  }
  assert.equal(steps(0, 0, -2), 'glass');
  assert.equal(steps(6.7, 0, -2), 'glass');
  assert.equal(steps(0, 0, 5.2), 'snow');
  assert.equal(steps(0, -18, -2), 'water');
  assert.equal(steps(-36.5, 0, 4.4), 'stone');
  assert.equal(steps(4, 31.2, -125), 'wood');
});

test('the swing creaks locally and the bridge hits once, including after a reload', () => {
  const events = [];
  function room(state) {
    const walk = createWalk(city);
    const swings = Object.fromEntries([...Object.keys(city.swings), 'minute'].map(id => [id, new Group()]));
    const audio = {
      at(p, name) { events.push([name, ...p.toArray()]); },
      ratchet(teeth) { events.push(['ratchet', teeth]); },
      slide(kind) { events.push(['slide', kind]); },
    };
    const mech = createMechanisms({ swings, walk, state, audio, fx: {} });
    const pos = new Vector3(0, 0, -23);
    function advance(frames) { for (let i = 0; i < frames; i++) mech.update(0.04, { pos }, pos); }
    return { mech, pos, advance };
  }
  const state = Object.assign(initial(), { f068_bell_birth: true, f068_bell_rest: true });
  const fresh = room(initial());
  fresh.mech.lower();
  fresh.advance(58);
  assert.deepEqual(events, [['ratchet', 6]]);
  fresh.advance(46);
  room(state).advance(110);
  assert.deepEqual(events, [['ratchet', 6], ['slide', 'bridge']]);
  fresh.pos.fromArray(city.sites.swing);
  fresh.advance(110);
  assert.deepEqual(events.slice(2), [['rope', ...city.swings.swing]]);
});
