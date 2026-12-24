// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { span } from '../../docs/demos/floor-068/level/north.js';
import { fires } from '../../docs/demos/floor-068/areas.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';
import { createMechanisms } from '../../docs/demos/floor-068/mechanisms.js';
import { createThings } from '../../docs/demos/floor-068/things.js';
import { conversation } from '../../docs/demos/floor-068/story.js';
import { objective } from '../../docs/demos/floor-068/lore.js';
import { initial } from '../../docs/demos/floor-068/progress.js';

function room(progress = {}) {
  const walk = createWalk(city), state = Object.assign(initial(), progress), pos = new Vector3();
  const swings = Object.fromEntries([...Object.keys(city.swings), 'minute'].map(id => [id, new Group()]));
  const heard = [], audio = { ratchet: () => heard.push('ratchet'), thud: () => heard.push('thud'), slide: () => heard.push('slide') };
  const game = { state, pos, audio, walk, swings, heard, fx: { glints() {} }, save() {}, record() {}, talk: {} };
  game.mech = createMechanisms(game);
  game.things = createThings(game);
  return game;
}

test('every fire has its bed of ash at the flame, clear of the revival point', () => {
  for (const [id, { at: [x, y, z], stand }] of Object.entries(fires)) {
    const ash = city.parts.filter(p => p.k === 'heap' && p.inside && p.x === x && p.z === z && Math.abs(p.y + .03 - y) < .001);
    assert.equal(ash.length, 1, id);
    assert.ok(Math.hypot(stand[0] - x, stand[2] - z) > 1, id);
  }
});

test('both bells retire the broken edge, the bridge lands once and stays open on reload', () => {
  const { state, pos, things, mech, walk, heard } = room({ f068_bell_rest: true });
  pos.fromArray(city.sites.gapSouth);
  const edge = () => things.near().some(q => q.id === 'note:gapSouth');
  assert.ok(edge());
  state.f068_bell_birth = true;
  assert.equal(edge(), false);
  const first = conversation('dagan', state);
  assert.match(first.text, /橋落下來/);
  assert.ok(first.choices[0].do.set.includes('f068_handbell'));
  mech.lower(); mech.lower();
  assert.equal(mech.bridge.down, false);
  for (let i = 0; i < 100; i++) mech.update(.04, { pos }, pos);
  assert.deepEqual(heard, ['ratchet', 'thud', 'slide']);
  for (const g of [{ walk, mech }, room(state)]) {
    assert.equal(g.mech.bridge.down, true);
    for (let z = span.hinge; z <= span.gap; z += .5) assert.ok(Math.abs(g.walk.floorAt(0, z, 0).y) < .1);
  }
});

test('reading a single page cannot reveal the pin. Taking it remains optional', () => {
  const { state, things, talk } = room();
  let page;
  talk.say = fn => { page = fn; };
  const book = things.list.find(q => q.id === 'diary');
  book.use();
  assert.equal(state.f068_diary, false);
  for (let i = 0; i < 3; i++) page().choices[0].run();
  assert.equal(state.f068_diary, true);
  assert.equal(state.f068_pin, false);
  page().choices[0].run();
  assert.equal(state.f068_pin, true);
  assert.equal(page().choices.length, 0);
});

test('local errands and the clock tower do not send a returning player back across the bridge', () => {
  const state = { ...initial(), f068_bell_birth: true, f068_bell_rest: true, f068_rubbing: true };
  assert.match(objective('hearth', state), /米拉/);
  for (const quarter of ['crown', 'hand', 'moon']) assert.doesNotMatch(objective(quarter, state), /年祭橋/);
  assert.doesNotMatch(objective('moon', state), /提歐/);
  state.f068_met_lighter = state.f068_promise = true;
  assert.match(objective('moon', state), /提歐/);
  state.f068_lorn = true;
  assert.doesNotMatch(objective('hearth', state), /米拉/);
});

test('at rest, each open-sided lift still blocks passage through its fixed bars', () => {
  for (const spec of city.lifts.filter(l => l.cage || l.basket)) {
    const { pos, walk, mech } = room();
    const l = mech.lifts.find(q => q.id === spec.id);
    pos.set(l.x, l.plate.y, l.z);
    const rider = { pos, radius: .32, tall: 1.75, air: false };
    walk.slide(rider, spec.cage ? 0 : 3, spec.cage ? 3 : 0);
    const clearance = spec.cage ? l.size[1] / 2 - (pos.z - l.z) : l.size[0] / 2 - (pos.x - l.x);
    assert.ok(clearance >= rider.radius + .1, spec.id);
  }
});

for (const spec of city.lifts) test(spec.id + ' shows travel direction, holds a rolling rider and waits for a new press', () => {
  const { mech, state, pos, walk } = room();
  const l = mech.lifts.find(q => q.id === spec.id), start = l.stop;
  pos.set(l.x, l.plate.y, l.z);
  const rider = { pos, radius: .32, tall: 1.75, air: false };
  walk.settle(rider, 0);
  if (l.needs) { assert.match(mech.liftCue(rider), /鎖/); state[l.needs] = true; }
  const tick = () => { mech.keep(rider); mech.update(.04, rider, pos); walk.settle(rider, .04); };
  assert.ok(mech.liftCue(rider).startsWith(l.stops[start] > l.stops[1 - start] ? '↓' : '↑'));
  for (let i = 0; i < 5; i++) tick();
  assert.equal(l.stop, start); assert.ok(l.cap.position.y < l.plate.y);
  const direction = l.cap.rotation.y;
  for (let i = 0; i < 5; i++) tick();
  assert.notEqual(l.stop, start);
  assert.match(mech.liftCue(rider), /上升中|下降中/);
  assert.equal(l.cap.rotation.y, direction);
  for (let i = 0; i < 700 && l.k < 1; i++) {
    if (l.k < .85) walk.slide(rider, .55, .46);
    else { pos.x = l.x; pos.z = l.z; }
    tick();
    assert.equal(rider.mover, l.plate, 'lost deck at ' + pos.y);
    assert.equal(pos.y, l.plate.y);
  }
  for (let i = 0; i < 30; i++) tick();
  assert.equal(l.k, 1);
  assert.equal(l.armed, false);
  assert.notEqual(l.cap.rotation.y, direction);
  assert.match(mech.liftCue(rider), /走出/);
  pos.z += l.radius + .1; tick();
  assert.equal(l.armed, true);
  assert.equal(l.cap.position.y, pos.y);
});
