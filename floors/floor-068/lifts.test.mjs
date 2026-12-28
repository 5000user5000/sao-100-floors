import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { treadRadius, treadTravel } from '../../docs/demos/floor-068/level/gear.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';
import { createMechanisms } from '../../docs/demos/floor-068/mechanisms.js';
import { quarterAt } from '../../docs/demos/floor-068/areas.js';
import { objective } from '../../docs/demos/floor-068/lore.js';

// Isolate the real mechanisms and collision geometry. Only the render groups and audio are stubs.
function setup(id, state = {}) {
  const walk = createWalk(city);
  const swings = Object.fromEntries(Object.keys(city.swings).map(id => [id, new Group()]));
  swings.minute = new Group();
  const mech = createMechanisms({ swings, walk, state, audio: {}, fx: {} });
  return { walk, mech, state, lift: mech.lifts.find(l => l.id === id) };
}

for (const spec of city.lifts) test(spec.id + ' carries a standing rider both ways', () => {
  const { walk, mech, state, lift } = setup(spec.id, spec.reveal ? { [spec.reveal]: true } : {});
  const pos = new Vector3(lift.x, lift.plate.y, lift.z);
  const rider = { pos, radius: .32, tall: 1.75, air: false };
  function tick(dt) {
    mech.keep(rider);
    mech.update(dt, rider, pos);
    walk.settle(rider, dt);
    // The rider stands on the wood as it sinks, then on the deck for the ride.
    const onButton = Math.hypot(pos.x - lift.x, pos.z - lift.z) < lift.radius;
    const above = onButton ? lift.plate.treadHeight : 0;
    if (lift.k < 1) assert.equal(above, 0);
    assert.equal(pos.y, lift.plate.y + above, 'rider height');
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
    // Keep the whole rider on the deck, including the 1.1 m radius bell lifts.
    const step = lift.half - rider.radius;
    assert.ok(step > lift.radius + 0.07);
    pos.z += step;
    tick(dt);
    pos.z -= step;
    for (let i = 0; i < Math.ceil(0.5 / dt); i++) tick(dt);
    assert.notEqual(lift.stop, start);
    for (let i = 0; i < Math.ceil((lift.span + 1) / dt); i++) tick(dt);
    assert.equal(lift.k, 1);
    assert.equal(pos.y, spec.stops[1 - start]);
  }
});

for (const [id, site, centre, exit] of [
  ['tower', 'bellBirth', [46, 42, -36], [46, 0, -36]],
  ['rope', 'bellRest', [13, -40, 42], [15, 6, 41.2]],
]) test(id + ' leaves the arena clear and both east landings accessible', () => {
  const { walk, mech, state, lift } = setup(id);
  const bell = new Vector3(...city.sites[site]), arena = new Vector3(...centre);
  const far = new Vector3(...exit), deck = new Vector3(lift.x, bell.y, lift.z);
  assert.ok(lift.x - lift.half > arena.x + 4);
  assert.ok(walk.straight(bell, arena));
  assert.ok(walk.straight(arena, deck), 'room to board from the west');
  assert.equal(walk.floorAt(arena.x, arena.z, arena.y).mover, null);
  assert.equal(quarterAt(deck), quarterAt(bell));
  state[lift.reveal] = true;
  for (let i = 0; i < 50; i++) mech.update(1 / 45, null, arena);
  assert.ok(walk.straight(arena, deck), 'clear after the deck surfaces');
  assert.equal(mech.send(lift, 1 - lift.stop), false, 'the bell still powers the lift');
  state[lift.needs] = true;
  assert.match(objective(quarterAt(bell), state, bell), /東側拱門/);
  assert.ok(mech.send(lift, 1 - lift.stop));
  for (let i = 0; i < 600 && lift.k < 1; i++) mech.update(1 / 45, null, arena);
  assert.equal(lift.plate.y, far.y);
  assert.equal(walk.floorAt(arena.x, arena.z, arena.y).y, bell.y, 'stationary floor under the former lift');
  assert.ok(walk.straight(bell, arena), 'the raised fence stays clear of the fight');
  assert.equal(walk.straight(arena, deck), false, 'empty shaft fenced off');
  deck.y = far.y;
  assert.equal(quarterAt(deck), id === 'rope' ? 'hearth' : 'tower');
  assert.ok(walk.straight(deck, far), 'clear exit through the arch');
});

for (const id of ['tower', 'rope']) test(id + ' has a small wood button that a boot can press off-centre', () => {
  const spec = city.lifts.find(l => l.id === id);
  const { walk, mech, lift } = setup(id, { [spec.reveal]: true, [spec.needs]: true });
  assert.equal(lift.half, 1.1);
  assert.equal(treadRadius, 0.16);
  assert.equal(lift.plate.treadHeight, 0.06);
  const pos = new Vector3(lift.x + 0.5, lift.plate.y, lift.z);
  const rider = { pos, radius: .32, tall: 1.75, air: false };
  const step = () => { walk.settle(rider, .02); mech.update(.02, rider, pos); };
  for (let i = 0; i < 25; i++) step();
  assert.equal(lift.stop, lift.home, 'walking near the edge does not start a trip');
  assert.equal(lift.plate.treadHeight, treadTravel);
  pos.x = lift.x + 0.4;
  for (let i = 0; i < 10; i++) step();
  assert.ok(lift.plate.treadHeight > 0 && lift.plate.treadHeight < treadTravel);
  assert.equal(lift.stop, lift.home, 'the button must sink first');
  for (let i = 0; i < 10; i++) step();
  assert.equal(lift.plate.treadHeight, 0);
  assert.notEqual(lift.stop, lift.home);
});

test('the rope well keeps the follow camera inside its masonry', () => {
  const { walk, lift: { x, z } } = setup('rope');
  for (const y of [-25, -16, -6, 1]) {
    assert.equal(quarterAt({ x, y, z }), 'names');
    for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) {
      const fraction = walk.ray(x, y, z, x + dx, y, z + dz, { crest: true });
      assert.ok(Math.abs(fraction * 4 - 1.43) < 0.01, 'inner face of the smaller well');
    }
  }
});

for (const [id, guardian, other] of [
  ['tower', 'f068_golem', 'f068_digger'],
  ['rope', 'f068_digger', 'f068_golem'],
]) test(id + ' stays paved and silent until its own guardian falls', () => {
  const { walk, mech, state, lift } = setup(id, { [other]: true });
  const { x, z, home, stops, seal, rig, body, cap, fences } = lift;
  const far = new Vector3(x, stops[1 - home], z);
  const pos = new Vector3(x, stops[home], z);
  const rider = { pos, radius: .32, tall: 1.75, air: false };
  // Even a save with the bell already rung must not expose a living guardian's lift.
  state[lift.needs] = true;
  for (const y of stops) {
    assert.equal(walk.floorAt(x, z, y).y, y);
    assert.equal(walk.floorAt(x, z, y).mover, null);
    assert.ok(walk.free(x - lift.half, y, z));
  }
  const step = () => { mech.update(.04, rider, pos); walk.settle(rider, .04); };
  for (let i = 0; i < 30; i++) step();
  assert.equal(lift.stop, home);
  assert.ok(seal.visible);
  assert.ok([rig, body, cap, ...fences].every(g => !g.visible));
  assert.equal(mech.liftCue(rider), '');
  assert.equal(mech.call(far), null);
  assert.equal(mech.send(lift, 1 - home), false);
  state[guardian] = true;
  step();
  assert.ok(!seal.visible && rig.visible && body.visible && cap.visible);
  assert.equal(mech.call(far), null, 'cannot recall a deck mid-reveal');
  for (let i = 0; i < 23; i++) { step(); assert.equal(rider.air, false); }
  assert.equal(lift.plate.y, stops[home]);
  assert.ok(rider.mover === lift.plate);
  assert.equal(mech.call(far)?.l.id, id);
  mech.reset();
  assert.ok(!seal.visible && body.visible);
  const restored = setup(id, { [guardian]: true }).lift;
  assert.ok(!restored.seal.visible && restored.body.visible);
  assert.equal(restored.rise, 1, 'reload skips the reveal');
});
