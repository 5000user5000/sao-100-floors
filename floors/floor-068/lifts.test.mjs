import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';
import { createMechanisms } from '../../docs/demos/floor-068/mechanisms.js';

// Isolate the real mechanisms and collision geometry. Only the render groups and audio are stubs.
for (const spec of city.lifts) test(spec.id + ' carries a standing rider both ways', () => {
  const walk = createWalk(city);
  const swings = Object.fromEntries(Object.keys(city.swings).map(id => [id, new Group()]));
  swings.minute = new Group();
  const state = {};
  const mech = createMechanisms({ swings, walk, state, audio: {}, fx: {} });
  const lift = mech.lifts.find(l => l.id === spec.id);
  const pos = new Vector3(lift.x, lift.plate.y, lift.z);
  const rider = { pos, radius: .32, tall: 1.75, air: false };
  function tick(dt) {
    mech.keep(rider);
    mech.update(dt, rider, pos);
    walk.settle(rider, dt);
    assert.equal(pos.y, lift.plate.y, 'rider height');
    assert.ok(rider.mover === lift.plate, 'lift contact at y=' + pos.y);
  }
  tick(0);
  if (lift.needs) {
    for (let i = 0; i < 30; i++) tick(1 / 60);
    assert.equal(lift.stop, spec.start);
    state[lift.needs] = true;
  }
  for (const dt of [1 / 60, 1 / 20]) {
    const start = lift.stop;
    // Step off the centre to rearm while staying on the smallest basket (half-depth 1.25).
    pos.z += 1.18;
    tick(dt);
    pos.z -= 1.18;
    for (let i = 0; i < Math.ceil(0.5 / dt); i++) tick(dt);
    assert.notEqual(lift.stop, start);
    for (let i = 0; i < Math.ceil((lift.span + 1) / dt); i++) tick(dt);
    assert.equal(lift.k, 1);
    assert.equal(pos.y, spec.stops[1 - start]);
  }
});
